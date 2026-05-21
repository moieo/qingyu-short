import { prisma } from "@/lib/prisma";
import { verifySession } from "@/lib/auth";
import { success, error } from "@/lib/api-utils";
import { ip2location } from "@/lib/geoip";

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

/** 获取单个短链接详情（含 PV/UV 和每日趋势） */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  const session = await verifySession();
  if (!session) return error("未登录", 401);

  const { code } = await params;
  const url = await prisma.shortUrl.findFirst({
    where: { shortCode: code },
    include: {
      user: { select: { id: true, name: true, email: true } },
      domain: { select: { domain: true, enableHttps: true } },
      visits: { orderBy: { visitedAt: "desc" }, take: 20 },
    },
  });

  if (!url) return error("未找到", 404);
  if (url.userId !== session.userId && session.role !== "ADMIN")
    return error("无权访问", 403);

  // 计算 UV（独立 IP 数）
  const uniqueIps = await prisma.visit.groupBy({
    by: ["ipAddress"],
    where: { shortUrlId: url.id, ipAddress: { not: null } },
    _count: true,
  });

  // 近 7 天每日 PV
  const dailyData: { date: string; pv: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const start = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const end = new Date(start.getTime() + 86400000);
    const count = await prisma.visit.count({
      where: { shortUrlId: url.id, visitedAt: { gte: start, lt: end } },
    });
    dailyData.push({ date: start.toISOString().slice(5, 10), pv: count });
  }

  // 为访问记录添加地理位置
  const visitsWithLocation = url.visits.map(v => ({
    ...v,
    location: ip2location(v.ipAddress || ""),
  }));

  const urlWithoutPwd = { ...url };
  delete (urlWithoutPwd as Record<string, unknown>).plainPassword;
  return success({
    ...urlWithoutPwd,
    domain: url.domain?.domain ?? null,
    domainHttps: url.domain?.enableHttps ?? true,
    domainId: undefined,
    visits: visitsWithLocation,
    uv: uniqueIps.length,
    dailyVisits: dailyData,
  });
}

/** 更新短链接 */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  const session = await verifySession();
  if (!session) return error("未登录", 401);

  const { code } = await params;
  const url = await prisma.shortUrl.findFirst({ where: { shortCode: code } });
  if (!url) return error("未找到", 404);
  if (url.userId !== session.userId && session.role !== "ADMIN")
    return error("无权访问", 403);

  const body = await req.json();
  const data: Record<string, unknown> = {};
  if (body.originalUrl !== undefined) {
    if (body.originalUrl.length > 2048) return error("URL 长度不能超过 2048 个字符");
    let parsedUrl;
    try { parsedUrl = new URL(body.originalUrl); }
    catch { return error("无效的 URL 格式"); }
    if (!["http:", "https:"].includes(parsedUrl.protocol)) return error("仅支持 http/https 链接");
    data.originalUrl = body.originalUrl;
  }
  if (body.name !== undefined) {
    if (body.name.length > 50) return error("名称长度不能超过 50 个字符");
    data.name = body.name;
  }
  if (body.note !== undefined) {
    if (body.note.length > 50) return error("备注长度不能超过 50 个字符");
    data.note = body.note;
  }
  if (body.isActive !== undefined) data.isActive = body.isActive;

  // maxVisits: 需要 canSetMaxVisits 或 canFullEdit 权限
  if (body.maxVisits !== undefined) {
    if (session.role !== "ADMIN") {
      const user = await prisma.user.findUnique({ where: { id: session.userId } });
      const maxVal = body.maxVisits ? parseInt(body.maxVisits, 10) : null;
      if (maxVal && !user?.canSetMaxVisits && !user?.canFullEdit)
        return error("无权限设置访问次数上限", 403);
      data.maxVisits = maxVal;
    } else {
      data.maxVisits = body.maxVisits ? parseInt(body.maxVisits, 10) : null;
    }
  }

  // expiresAt: 完整编辑需 canFullEdit 权限
  if (body.expiresAt !== undefined) {
    if (session.role !== "ADMIN") {
      const user = await prisma.user.findUnique({ where: { id: session.userId } });
      if (!user?.canFullEdit) return error("无权限修改过期时间", 403);
    }
    const newExpiresAt = parseExpiration(body.expiresAt);
    if (session.role !== "ADMIN") {
      const user = await prisma.user.findUnique({ where: { id: session.userId } });
      if (user?.maxExpirationDays && newExpiresAt) {
        const maxDate = new Date(Date.now() + user.maxExpirationDays * 86400000);
        if (newExpiresAt.getTime() > maxDate.getTime()) return error("有效期超过允许的最大天数");
      }
    }
    data.expiresAt = newExpiresAt;
  }

  const updated = await prisma.shortUrl.update({
    where: { id: url.id },
    data,
    include: {
      domain: { select: { domain: true, enableHttps: true } },
    },
  });

  const updatedWithoutPwd = { ...updated };
  delete (updatedWithoutPwd as Record<string, unknown>).plainPassword;
  return success({
    ...updatedWithoutPwd,
    domain: updated.domain?.domain ?? null,
    domainHttps: updated.domain?.enableHttps ?? true,
    domainId: undefined,
  });
}

/** 删除短链接 */
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  const session = await verifySession();
  if (!session) return error("未登录", 401);

  const { code } = await params;
  const url = await prisma.shortUrl.findFirst({ where: { shortCode: code } });
  if (!url) return error("未找到", 404);
  if (url.userId !== session.userId && session.role !== "ADMIN")
    return error("无权访问", 403);

  await prisma.shortUrl.delete({ where: { id: url.id } });
  return success({ message: "已删除" });
}
