import { prisma } from "@/lib/prisma";
import { verifySession } from "@/lib/auth";
import { success, error } from "@/lib/api-utils";

/** 概览统计数据（图表用） */
export async function GET() {
  const session = await verifySession();
  if (!session) return error("未登录", 401);

  const isAdmin = session.role === "ADMIN";
  const baseFilter = isAdmin ? {} : { userId: session.userId };

  // 总链接数
  const totalLinks = await prisma.shortUrl.count({ where: baseFilter });

  // 活跃链接（未过期 + 已启用）
  const activeLinks = await prisma.shortUrl.count({
    where: { ...baseFilter, isActive: true, OR: [{ expiresAt: null }, { expiresAt: { gte: new Date() } }] },
  });

  // 总访问量
  const visitAgg = await prisma.visit.aggregate({
    _count: true,
    where: isAdmin ? undefined : { shortUrl: { userId: session.userId } },
  });
  const totalVisits = visitAgg._count;

  // 加密数
  const encryptedLinks = await prisma.shortUrl.count({
    where: { ...baseFilter, passwordType: { not: "NONE" } },
  });

  // 过期状态分布
  const now = new Date();
  const permanentLinks = await prisma.shortUrl.count({ where: { ...baseFilter, expiresAt: null } });
  const expiredLinks = await prisma.shortUrl.count({ where: { ...baseFilter, expiresAt: { lt: now }, isActive: true } });
  const disabledLinks = await prisma.shortUrl.count({ where: { ...baseFilter, isActive: false } });
  const activeNotExpired = activeLinks - permanentLinks;

  // 近 7 天访问趋势
  const days: { date: string; count: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const start = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const end = new Date(start.getTime() + 86400000);
    const count = await prisma.visit.count({
      where: {
        visitedAt: { gte: start, lt: end },
        ...(isAdmin ? {} : { shortUrl: { userId: session.userId } }),
      },
    });
    days.push({ date: start.toISOString().slice(0, 10), count });
  }

  // 各用户链接数（仅管理员）
  let byUser: { name: string; count: number }[] = [];
  if (isAdmin) {
    const users = await prisma.user.findMany({ select: { id: true, name: true, _count: { select: { shortUrls: true } } } });
    byUser = users.map(u => ({ name: u.name, count: u._count.shortUrls }));
  }

  return success({
    totalLinks,
    activeLinks,
    totalVisits,
    encryptedLinks,
    distribution: { permanent: permanentLinks, active: activeNotExpired, expired: expiredLinks, disabled: disabledLinks },
    dailyVisits: days,
    byUser,
  });
}
