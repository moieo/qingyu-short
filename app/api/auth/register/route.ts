import { prisma } from "@/lib/prisma";
import { verifySession } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { success, error } from "@/lib/api-utils";

/** 注册 — 仅管理员可调用（等同于创建用户） */
export async function POST(req: Request) {
  const session = await verifySession();
  if (!session || session.role !== "ADMIN") return error("无权访问", 403);

  try {
    const { email, name, password, role, canCreatePermanent } = await req.json();
    if (!email || !name || !password) return error("请填写所有字段");

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return error("邮箱已被注册");

    const hashed = await hashPassword(password);
    const user = await prisma.user.create({
      data: { email, name, password: hashed, role: role || "USER", canCreatePermanent: canCreatePermanent || false },
    });

    return success({ id: user.id, email: user.email, name: user.name, role: user.role }, 201);
  } catch {
    return error("注册失败", 500);
  }
}
