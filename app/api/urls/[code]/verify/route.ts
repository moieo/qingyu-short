import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import { success, error } from "@/lib/api-utils";
import { getClientIp } from "@/lib/ip";
import { rateLimit } from "@/lib/rate-limit";

const limiter = rateLimit({ windowMs: 60000, max: 10 });

/** 验证密码并返回真实 URL（记录访问） */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;
  const { password, domain } = await req.json();

  // 频率限制：每个 code 每分钟最多 10 次尝试
  const ip = getClientIp(req);
  const limitKey = `verify:${code}:${ip}`;
  if (!limiter.check(limitKey)) return error("请求过于频繁，请稍后再试", 429);

  // 验证 domain 与请求的 Host 头一致
  const host = req.headers.get("host") || "";
  const requestHost = host.replace(/:\d+$/, "");
  if (domain && domain !== requestHost) return error("域名不匹配", 403);

  // 按 (domain, shortCode) 查找
  let domainId: string | null = null;
  if (domain) {
    const domainRecord = await prisma.domain.findUnique({ where: { domain } });
    if (domainRecord) domainId = domainRecord.id;
  }
  const url = await prisma.shortUrl.findFirst({ where: { shortCode: code, domainId } });
  if (!url) return error("短链接不存在", 404);
  if (!url.isActive) return error("短链接已禁用", 410);

  // 检查有效期
  if (url.expiresAt && new Date() > url.expiresAt) {
    return error("短链接已过期", 410);
  }

  // 检查访问次数限制
  if (url.remainingVisits != null && url.remainingVisits <= 0) {
    return error("短链接已达到访问次数上限", 410);
  }

  // 密码验证
  if (url.password) {
    if (!password) return error("需要密码", 401);
    const valid = await verifyPassword(password, url.password);
    if (!valid) return error("密码错误", 403);
  }

  // 记录访问
  const ua = req.headers.get("user-agent") || "";

  await prisma.$transaction([
    prisma.visit.create({
      data: { shortUrlId: url.id, ipAddress: ip, userAgent: ua },
    }),
    prisma.shortUrl.update({
      where: { id: url.id },
      data: { visitCount: { increment: 1 }, remainingVisits: { decrement: 1 } },
    }),
  ]);

  return success({ originalUrl: url.originalUrl });
}
