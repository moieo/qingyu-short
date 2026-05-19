import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import { success, error } from "@/lib/api-utils";

/** 验证密码并返回真实 URL（记录访问） */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;
  const { password } = await req.json();

  const url = await prisma.shortUrl.findUnique({ where: { shortCode: code } });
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
  const ip = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip") || "unknown";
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
