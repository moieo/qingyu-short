import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import { success, error } from "@/lib/api-utils";
import { getClientIp } from "@/lib/ip";

/** 验证密码并返回真实 URL（记录访问） */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;
  const { password, domain } = await req.json();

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
  if (url.maxVisits && url.visitCount >= url.maxVisits) {
    return error("短链接已达到访问次数上限", 410);
  }

  // 密码验证
  if (url.password) {
    if (!password) return error("需要密码", 401);
    const valid = await verifyPassword(password, url.password);
    if (!valid) return error("密码错误", 403);
  }

  // 记录访问
  const ip = getClientIp(req);
  const ua = req.headers.get("user-agent") || "";

  await Promise.all([
    prisma.visit.create({
      data: { shortUrlId: url.id, ipAddress: ip, userAgent: ua },
    }),
    prisma.shortUrl.update({
      where: { id: url.id },
      data: { visitCount: { increment: 1 } },
    }),
  ]);

  return success({ originalUrl: url.originalUrl });
}
