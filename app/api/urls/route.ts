import { prisma } from "@/lib/prisma";
import { verifySession } from "@/lib/auth";
import { hashPassword, generateNumericPassword } from "@/lib/password";
import { generateShortCode } from "@/lib/shortcode";
import { success, error } from "@/lib/api-utils";
import type { Prisma } from "@prisma/client";

function parseExpiration(value: string | null | undefined): Date | null {
  if (!value || value === "permanent") return null;
  const match = value.match(/^(\d+)(h|d|M|y)$/);
  if (match) {
    const num = parseInt(match[1]);
    const unit = match[2];
    const now = new Date();
    switch (unit) {
      case "h": return new Date(now.getTime() + num * 3600000);
      case "d": return new Date(now.getTime() + num * 86400000);
      case "M": now.setMonth(now.getMonth() + num); return now;
      case "y": now.setFullYear(now.getFullYear() + num); return now;
    }
  }
  const iso = Date.parse(value);
  if (!isNaN(iso)) return new Date(iso);
  return null;
}

async function handlePassword(passwordType: string, customPassword?: string) {
  if (passwordType === "none" || !passwordType)
    return { passwordHash: null, plainPassword: null, pwdType: "NONE" as const };
  if (passwordType === "random") {
    const plain = generateNumericPassword();
    return { passwordHash: await hashPassword(plain), plainPassword: plain, pwdType: "RANDOM_NUMERIC" as const };
  }
  if (passwordType === "numeric") {
    // 6位数字密码：提供 customPassword 则用指定的，否则随机
    const plain = customPassword || generateNumericPassword();
    if (customPassword && !/^\d{6}$/.test(customPassword)) throw new Error("6位数字密码必须为6位纯数字");
    return { passwordHash: await hashPassword(plain), plainPassword: plain, pwdType: "RANDOM_NUMERIC" as const };
  }
  if (passwordType === "custom") {
    if (!customPassword) throw new Error("自定义密码不能为空");
    return { passwordHash: await hashPassword(customPassword), plainPassword: customPassword, pwdType: "CUSTOM_TEXT" as const };
  }
  return { passwordHash: null, plainPassword: null, pwdType: "NONE" as const };
}

/** 列出短链接 */
export async function GET(req: Request) {
  const session = await verifySession();
  if (!session) return error("未登录", 401);

  const url = new URL(req.url);
  const q = url.searchParams.get("q")?.trim();
  const scope = url.searchParams.get("scope"); // mine | all (admin)
  const userId = url.searchParams.get("userId"); // admin filter
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  const expiring = url.searchParams.get("expiring");
  const status = url.searchParams.get("status"); // active | disabled | expired
  const page = parseInt(url.searchParams.get("page") || "1", 10);
  const pageSize = parseInt(url.searchParams.get("pageSize") || "50", 10);
  const skip = (page - 1) * pageSize;

  const where: Prisma.ShortUrlWhereInput = {};

  // 权限控制
  if (session.role === "ADMIN") {
    if (scope === "mine") {
      where.userId = session.userId;
    } else if (userId) {
      where.userId = userId;
    }
    // scope=all → 无过滤
  } else {
    where.userId = session.userId;
  }

  // 关键词搜索
  if (q) {
    where.OR = [
      { shortCode: { contains: q } },
      { originalUrl: { contains: q } },
      { name: { contains: q } },
    ];
  }

  // 创建时间范围
  if (from || to) {
    where.createdAt = {};
    if (from) (where.createdAt as Prisma.DateTimeFilter).gte = new Date(from);
    if (to) (where.createdAt as Prisma.DateTimeFilter).lte = new Date(to);
  }

  // 即将过期（24小时内）
  if (expiring === "true") {
    const now = new Date();
    const soon = new Date(now.getTime() + 24 * 3600000);
    where.expiresAt = { not: null, gte: now, lte: soon };
  }

  // 状态过滤（使用 AND 避免与搜索 OR 冲突）
  if (status === "active") {
    where.isActive = true;
    where.AND = [
      { OR: [
        { expiresAt: null },
        { expiresAt: { gte: new Date() } },
      ]},
    ];
  } else if (status === "disabled") {
    where.isActive = false;
  } else if (status === "expired") {
    where.isActive = true;
    where.expiresAt = { not: null, lt: new Date() };
  } else if (status === "exhausted") {
    const exhausted = await prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM short_urls
      WHERE max_visits IS NOT NULL AND visit_count >= max_visits
    `;
    where.id = { in: exhausted.map(r => r.id) };
  }

  const [urls, total] = await Promise.all([
    prisma.shortUrl.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: pageSize,
      include: {
        user: { select: { id: true, name: true, email: true } },
        domain: { select: { domain: true, enableHttps: true } },
      },
    }),
    prisma.shortUrl.count({ where }),
  ]);

  const items = urls.map(u => ({
    ...u,
    domain: u.domain?.domain ?? null,
    domainHttps: u.domain?.enableHttps ?? true,
    domainId: undefined,
  }));

  const [defaultDomainSetting, defaultDomainHttpsSetting, copyTemplateSetting] = await Promise.all([
    prisma.systemSetting.findUnique({ where: { key: "default_domain" } }),
    prisma.systemSetting.findUnique({ where: { key: "default_domain_https" } }),
    prisma.systemSetting.findUnique({ where: { key: "copy_template" } }),
  ]);

  return success({
    items, total, page, pageSize, totalPages: Math.ceil(total / pageSize),
    defaultDomain: defaultDomainSetting?.value ?? null,
    defaultDomainHttps: defaultDomainHttpsSetting?.value !== "false",
    copyTemplate: copyTemplateSetting?.value ?? null,
  });
}

/** 创建短链接 */
export async function POST(req: Request) {
  const session = await verifySession();
  if (!session) return error("未登录", 401);

  try {
    const { originalUrl, name, note, domain, expiration, passwordType, customPassword, customCode, maxVisits } = await req.json();
    if (!originalUrl) return error("原始 URL 不能为空");
    if (originalUrl.length > 2048) return error("URL 长度不能超过 2048 个字符");
    if (name && name.length > 50) return error("名称长度不能超过 50 个字符");
    if (note && note.length > 50) return error("备注长度不能超过 50 个字符");

    let parsedUrl;
    try { parsedUrl = new URL(originalUrl); }
    catch { return error("无效的 URL 格式"); }
    if (!parsedUrl || !["http:", "https:"].includes(parsedUrl.protocol)) return error("仅支持 http/https 链接");

    const user = await prisma.user.findUnique({ where: { id: session.userId } });
    if (!user) return error("用户不存在");

    if (!name) return error("名称不能为空");

    // 先解析有效期，再校验权限
    const expiresAt = parseExpiration(expiration);
    if (expiresAt === undefined) return error("无效的有效期格式");

    if (customCode && !user.canCustomCode) return error("无权限使用自定义短码");
    if (maxVisits) {
      if (!user.canSetMaxVisits) return error("无权限设置访问次数上限");
      if (user.maxVisitsLimit && parseInt(maxVisits, 10) > user.maxVisitsLimit) return error("访问次数上限超过允许的最大值");
    }
    if (expiration && expiration !== "permanent" && !user.canSetExpiration) return error("无权限设置有效期");
    if (!user.canCreatePermanent && expiresAt === null && (!expiration || expiration === "permanent")) {
      return error("您没有创建永久链接的权限");
    }
    if (user.maxExpirationDays && expiresAt) {
      const maxDate = new Date(Date.now() + user.maxExpirationDays * 86400000);
      if (expiresAt.getTime() > maxDate.getTime()) return error("有效期超过允许的最大天数");
    }
    if (passwordType && passwordType !== "none") {
      if (!user.canSetPassword) return error("无权限设置密码");
      if (passwordType === "numeric" && !user.canSetNumericPwd) return error("无权限设置数字密码");
      if (passwordType === "custom" && !user.canSetTextPwd) return error("无权限设置文本密码");
    }

    // 自定义短码校验
    let shortCode = "";
    let domainRecord: { id: string; enableHttps: boolean } | null = null;
    if (domain) {
      domainRecord = await prisma.domain.findUnique({ where: { domain } });
    }
    const domainId = domainRecord?.id ?? null;

    if (customCode) {
      if (!/^[a-zA-Z0-9_-]{3,16}$/.test(customCode))
        return error("短码仅支持字母/数字/下划线/短横线，3-16位");
      const exists = customCode ? await prisma.shortUrl.findFirst({
        where: { shortCode: customCode, domainId },
      }) : null;
      if (exists) return error("该短码已被使用");
      shortCode = customCode;
    }

    const { passwordHash, plainPassword, pwdType } = await handlePassword(passwordType, customPassword);

    if (!shortCode) {
      shortCode = generateShortCode();
      for (let i = 0; i < 5; i++) {
        const exists = await prisma.shortUrl.findFirst({ where: { shortCode, domainId } });
        if (!exists) break;
        shortCode = generateShortCode();
      }
    }

    const created = await prisma.shortUrl.create({
      data: {
        shortCode,
        ...(domainRecord ? { domain: { connect: { id: domainRecord.id } } } : {}),
        originalUrl,
        ...(name ? { name } : {}),
        ...(note ? { note } : {}),
        maxVisits: maxVisits ? parseInt(maxVisits, 10) : undefined,
        password: passwordHash,
        passwordType: pwdType,
        plainPassword,
        expiresAt,
        user: { connect: { id: session.userId } },
      },
      include: {
        domain: { select: { domain: true, enableHttps: true } },
      },
    });

    return success({
      id: created.id,
      shortCode: created.shortCode,
      domain: created.domain?.domain ?? null,
      domainHttps: created.domain?.enableHttps ?? true,
      originalUrl: created.originalUrl,
      name: created.name,
      note: created.note,
      maxVisits: created.maxVisits,
      passwordType: created.passwordType,
      plainPassword: created.plainPassword,
      expiresAt: created.expiresAt,
      visitCount: 0,
      isActive: true,
      createdAt: created.createdAt,
    }, 201);
  } catch (e) {
    return error(e instanceof Error ? e.message : "创建失败", 500);
  }
}
