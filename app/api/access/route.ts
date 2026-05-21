import { prisma } from "@/lib/prisma";
import { hashPassword, generateNumericPassword } from "@/lib/password";
import { generateShortCode } from "@/lib/shortcode";
import { success, error } from "@/lib/api-utils";
import { hashApiKey } from "@/lib/api-key";

/**
 * API Key 接入接口
 * POST /api/access
 * Header: Authorization: Bearer <api-key>
 */
export async function POST(req: Request) {
  const authHeader = req.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer "))
    return error("缺少 API Key", 401);

  const apiKey = authHeader.slice(7);
  const apiKeyHash = hashApiKey(apiKey);
  let user = await prisma.user.findUnique({ where: { apiKeyHash } });
  // 兼容旧版明文 Key（未迁移的老 Key）
  if (!user) user = await prisma.user.findUnique({ where: { apiKey } });
  if (!user || user.deletedAt) return error("无效的 API Key", 401);

  try {
    const { originalUrl, name, note, domain, customCode, maxVisits: remainingVisits, expiration, passwordType, customPassword } = await req.json();
    if (!originalUrl) return error("originalUrl 不能为空");

    let parsedUrl;
    try { parsedUrl = new URL(originalUrl); }
    catch { return error("无效的 URL 格式"); }
    if (!parsedUrl || !["http:", "https:"].includes(parsedUrl.protocol)) return error("仅支持 http/https 链接");

    // 有效期解析
    let expiresAt: Date | null = null;
    if (expiration && expiration !== "permanent") {
      const match = String(expiration).match(/^(\d+)(h|d|M|y)$/);
      if (match) {
        const num = parseInt(match[1]), unit = match[2], now = new Date();
        if (unit === "h") expiresAt = new Date(now.getTime() + num * 3600000);
        else if (unit === "d") expiresAt = new Date(now.getTime() + num * 86400000);
        else if (unit === "M") { now.setMonth(now.getMonth() + num); expiresAt = now; }
        else if (unit === "y") { now.setFullYear(now.getFullYear() + num); expiresAt = now; }
      } else {
        const iso = Date.parse(String(expiration));
        if (!isNaN(iso)) expiresAt = new Date(iso);
      }
    }

    if (!user.canCreatePermanent && expiresAt === null && (!expiration || expiration === "permanent"))
      return error("无权限创建永久链接", 403);

    // 自定义短码校验
    let shortCode = "";
    let domainRecord: { id: string } | null = null;
    if (domain) domainRecord = await prisma.domain.findUnique({ where: { domain } });
    const domainId = domainRecord?.id ?? null;

    if (customCode) {
      if (!/^[a-zA-Z0-9_-]{3,16}$/.test(customCode))
        return error("短码仅支持字母/数字/_-，3-16位");
      const exists = customCode ? await prisma.shortUrl.findFirst({
        where: { shortCode: customCode, domainId },
      }) : null;
      if (exists) return error("该短码已被使用");
      shortCode = customCode;
    }

    // 密码处理
    let passwordHash: string | null = null;
    let plainPassword: string | null = null;
    const pwdType = passwordType || "none";
    if (pwdType === "random") {
      plainPassword = generateNumericPassword();
      passwordHash = await hashPassword(plainPassword);
    } else if (pwdType === "numeric") {
      if (customPassword && !/^\d{6}$/.test(customPassword))
        return error("6位数字密码必须为6位纯数字");
      const np = customPassword || generateNumericPassword();
      plainPassword = np;
      passwordHash = await hashPassword(np);
    } else if (pwdType === "custom") {
      if (!customPassword) return error("customPassword 不能为空");
      plainPassword = customPassword;
      passwordHash = await hashPassword(customPassword);
    }

    if (!shortCode) {
      shortCode = generateShortCode();
      for (let i = 0; i < 5; i++) {
        const exists = await prisma.shortUrl.findFirst({ where: { shortCode, domainId } });
        if (!exists) break;
        shortCode = generateShortCode();
      }
    }

    const url = await prisma.shortUrl.create({
      data: {
        shortCode,
        ...(domainRecord ? { domain: { connect: { id: domainRecord.id } } } : {}),
        originalUrl,
        ...(name ? { name } : {}),
        ...(note ? { note } : {}),
        remainingVisits: remainingVisits ? parseInt(remainingVisits, 10) : undefined,
        password: passwordHash,
        passwordType: pwdType === "none" ? "NONE" : pwdType === "numeric" || pwdType === "random" ? "RANDOM_NUMERIC" : "CUSTOM_TEXT",
        plainPassword,
        expiresAt,
        user: { connect: { id: user.id } },
      },
    });

    const host = domainId ? domain : process.env.NEXT_PUBLIC_BASE_URL || req.headers.get("host") || "";
    return success({
      shortUrl: `${/^https?:\/\//.test(host) ? host : `https://${host}`}/${url.shortCode}`,
      shortCode: url.shortCode,
      plainPassword: url.plainPassword,
      passwordType: url.passwordType,
      expiresAt: url.expiresAt,
    }, 201);
  } catch {
    return error("创建失败", 500);
  }
}
