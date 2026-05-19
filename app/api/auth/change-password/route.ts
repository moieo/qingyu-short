import { prisma } from "@/lib/prisma";
import { verifySession } from "@/lib/auth";
import { hashPassword, verifyPassword } from "@/lib/password";
import { success, error } from "@/lib/api-utils";

/** 修改当前用户密码 */
export async function POST(req: Request) {
  const session = await verifySession();
  if (!session) return error("未登录", 401);

  const { currentPassword, newPassword } = await req.json();
  if (!currentPassword || !newPassword) return error("请填写所有字段");
  if (newPassword.length < 4) return error("新密码至少 4 位");

  const user = await prisma.user.findUnique({ where: { id: session.userId } });
  if (!user) return error("用户不存在");

  const valid = await verifyPassword(currentPassword, user.password);
  if (!valid) return error("当前密码错误");

  const hashed = await hashPassword(newPassword);
  await prisma.user.update({
    where: { id: session.userId },
    data: { password: hashed },
  });

  return success({ message: "密码已更新" });
}
