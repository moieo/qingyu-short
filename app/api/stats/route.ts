import { prisma } from "@/lib/prisma";
import { verifySession } from "@/lib/auth";
import { success, error } from "@/lib/api-utils";
import { ip2country } from "@/lib/geoip";

/** 获取每日 PV/UV 数据 */
async function getDailyStats(userId?: string) {
  const userFilter = userId ? { shortUrl: { userId } } : {};
  const days: { date: string; pv: number; uv: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const start = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const end = new Date(start.getTime() + 86400000);
    const pv = await prisma.visit.count({
      where: { visitedAt: { gte: start, lt: end }, ...userFilter },
    });
    // UV: 当日独立 IP 数
    const uv = userId
      ? (await prisma.visit.groupBy({
          by: ["ipAddress"],
          where: { visitedAt: { gte: start, lt: end }, ...userFilter, ipAddress: { not: null } },
          _count: true,
        })).length
      : (await prisma.visit.groupBy({
          by: ["ipAddress"],
          where: { visitedAt: { gte: start, lt: end }, ipAddress: { not: null } },
          _count: true,
        })).length;
    days.push({ date: start.toISOString().slice(5, 10), pv, uv });
  }
  return days;
}

async function getStats(userId?: string) {
  const filter = userId ? { userId } : {};
  const visitFilter = userId ? { shortUrl: { userId } } : {};

  const totalLinks = await prisma.shortUrl.count({ where: filter });
  const activeLinks = await prisma.shortUrl.count({
    where: { ...filter, isActive: true, OR: [{ expiresAt: null }, { expiresAt: { gte: new Date() } }] },
  });
  const totalVisits = await prisma.visit.count({ where: visitFilter });
  const encryptedLinks = await prisma.shortUrl.count({ where: { ...filter, passwordType: { not: "NONE" } } });

  const now = new Date();
  const permanentLinks = await prisma.shortUrl.count({ where: { ...filter, expiresAt: null } });
  const expiredLinks = await prisma.shortUrl.count({ where: { ...filter, expiresAt: { lt: now }, isActive: true } });
  const disabledLinks = await prisma.shortUrl.count({ where: { ...filter, isActive: false } });
  const activeNotExpired = activeLinks - permanentLinks;

  const days = await getDailyStats(userId);

  const topUrls = await prisma.shortUrl.findMany({
    where: filter,
    orderBy: { visitCount: "desc" },
    take: 5,
    select: { shortCode: true, originalUrl: true, visitCount: true, name: true },
  });

  // 总 UV
  const totalUv = await prisma.visit.groupBy({
    by: ["ipAddress"],
    where: { ...visitFilter, ipAddress: { not: null } },
    _count: true,
  });

  // 浏览器分布 + 地理分布（按 User-Agent 和 IP 分类）
  const allUas = await prisma.visit.findMany({
    where: { ...visitFilter, userAgent: { not: null } },
    select: { userAgent: true, ipAddress: true },
    take: 1000,
  });
  const browserDist: Record<string, number> = { Chrome: 0, Firefox: 0, Safari: 0, Edge: 0, Opera: 0, "Samsung Internet": 0, "UC Browser": 0, QQ: 0, Other: 0 };
  const osDist: Record<string, number> = { Windows: 0, macOS: 0, Linux: 0, Android: 0, iOS: 0, "HarmonyOS": 0, "Chrome OS": 0, Other: 0 };
  for (const item of allUas) {
    const ua = item.userAgent || "";
    if (ua.includes("Chrome") && !ua.includes("Edg") && !ua.includes("OPR") && !ua.includes("Samsung")) browserDist.Chrome++;
    else if (ua.includes("Firefox")) browserDist.Firefox++;
    else if (ua.includes("Safari") && !ua.includes("Chrome")) browserDist.Safari++;
    else if (ua.includes("Edg")) browserDist.Edge++;
    else if (ua.includes("OPR") || ua.includes("Opera")) browserDist.Opera++;
    else if (ua.includes("Samsung")) browserDist["Samsung Internet"]++;
    else if (ua.includes("UCBrowser") || ua.includes("UCWEB")) browserDist["UC Browser"]++;
    else if (ua.includes("QQBrowser") || ua.includes("QQ/")) browserDist.QQ++;
    else browserDist.Other++;
    if (ua.includes("Windows")) osDist.Windows++;
    else if (ua.includes("Mac OS") && !ua.includes("HarmonyOS")) osDist.macOS++;
    else if (ua.includes("Linux") && !ua.includes("Android") && !ua.includes("HarmonyOS")) osDist.Linux++;
    else if (ua.includes("Android")) {
      if (ua.includes("HarmonyOS") || ua.includes("Harmony")) osDist.HarmonyOS++;
      else osDist.Android++;
    }
    else if (ua.includes("iPhone") || ua.includes("iPad") || ua.includes("iOS")) osDist.iOS++;
    else if (ua.includes("CrOS") || ua.includes("Chrome OS")) osDist["Chrome OS"]++;
    else if (ua.includes("HarmonyOS") || ua.includes("Harmony")) osDist.HarmonyOS++;
    else osDist.Other++;
  }

  // 访问时段分布（按小时）
  const hourlyBuckets: number[] = Array(24).fill(0);
  const allVisits = await prisma.visit.findMany({
    where: visitFilter,
    select: { visitedAt: true },
    take: 5000,
  });
  for (const v of allVisits) {
    hourlyBuckets[new Date(v.visitedAt).getHours()]++;
  }

  // 地理分布（中国按省份，其他国家按国家）
  const geoIps = await prisma.visit.findMany({
    where: { ...visitFilter, ipAddress: { not: null } },
    select: { ipAddress: true },
    take: 2000,
  });
  const geoData: Record<string, number> = {};
  for (const { ipAddress } of geoIps) {
    if (!ipAddress) continue;
    const name = ip2country(ipAddress);
    if (name && name !== "未知" && name !== "内网") {
      geoData[name] = (geoData[name] || 0) + 1;
    }
  }
  const geoDist = Object.entries(geoData)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 10);

  // 近 7 天创建趋势
  const createdTrend: { date: string; count: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const start = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const end = new Date(start.getTime() + 86400000);
    const count = await prisma.shortUrl.count({
      where: { ...filter, createdAt: { gte: start, lt: end } },
    });
    createdTrend.push({ date: start.toISOString().slice(5, 10), count });
  }

  return {
    totalLinks,
    activeLinks,
    totalVisits,
    totalUv: totalUv.length,
    encryptedLinks,
    distribution: { permanent: permanentLinks, active: activeNotExpired, expired: expiredLinks, disabled: disabledLinks },
    dailyVisits: days,
    topUrls: topUrls.map(u => ({ shortCode: u.shortCode, name: u.name, url: u.originalUrl, visits: u.visitCount })),
    browserDist: Object.entries(browserDist).filter(([, v]) => v > 0).map(([name, value]) => ({ name, value })),
    osDist: Object.entries(osDist).filter(([, v]) => v > 0).map(([name, value]) => ({ name, value })),
    hourlyDist: hourlyBuckets,
    createdTrend,
    geoDist,
  };
}

/** 概览统计数据 */
export async function GET() {
  const session = await verifySession();
  if (!session) return error("未登录", 401);

  const isAdmin = session.role === "ADMIN";

  // 我的数据
  const myStats = await getStats(session.userId);

  // 管理员额外获取全站数据
  const totalStats = isAdmin ? await getStats() : null;

  return success({
    isAdmin,
    my: myStats,
    total: totalStats,
  });
}
