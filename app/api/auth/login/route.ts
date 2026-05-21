import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/auth";
import { verifyPassword } from "@/lib/password";
import { success, error } from "@/lib/api-utils";
import { getClientIp } from "@/lib/ip";
import { rateLimit } from "@/lib/rate-limit";

const limiter = rateLimit({ windowMs: 60000, max: 5 });

export async function POST(req: Request) {
  try {
    const { email, password } = await req.json();
    if (!email || !password) return error("邮箱和密码不能为空");

    // 频率限制：每个 IP 每分钟最多 5 次登录尝试
    const ip = getClientIp(req);
    if (!limiter.check(`login:${ip}`)) return error("登录尝试过于频繁，请稍后再试", 429);

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return error("邮箱或密码错误", 401);

    const valid = await verifyPassword(password, user.password);
    if (!valid) return error("邮箱或密码错误", 401);

    // 签发 JWT（含 jti）并创建 session 记录
    const jti = await createSession({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    const ua = req.headers.get("user-agent") || "";

    await prisma.session.create({
      data: { jti, userId: user.id, ipAddress: ip, userAgent: ua },
    });

    return success({ id: user.id, email: user.email, name: user.name, role: user.role });
  } catch {
    return error("登录失败", 500);
  }
}
