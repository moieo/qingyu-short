import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/auth";
import { verifyPassword } from "@/lib/password";
import { success, error } from "@/lib/api-utils";

export async function POST(req: Request) {
  try {
    const { email, password } = await req.json();
    if (!email || !password) return error("邮箱和密码不能为空");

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

    const ip = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip") || "unknown";
    const ua = req.headers.get("user-agent") || "";

    await prisma.session.create({
      data: { jti, userId: user.id, ipAddress: ip, userAgent: ua },
    });

    return success({ id: user.id, email: user.email, name: user.name, role: user.role });
  } catch {
    return error("登录失败", 500);
  }
}
