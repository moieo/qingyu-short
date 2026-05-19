import { prisma } from "@/lib/prisma";
import { verifySession } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { success, error } from "@/lib/api-utils";

/** 更新用户信息 */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await verifySession();
  if (!session || session.role !== "ADMIN") return error("无权访问", 403);

  const { id } = await params;
  const body = await req.json();

  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) return error("用户不存在", 404);

  const data: Record<string, unknown> = {};
  if (body.name !== undefined) data.name = body.name;
  if (body.role !== undefined) data.role = body.role;
  if (body.canCreatePermanent !== undefined)
    data.canCreatePermanent = body.canCreatePermanent;
  if (body.password) data.password = await hashPassword(body.password);
  if (body.apiKey !== undefined) data.apiKey = body.apiKey || null;
  if (body.canCustomCode !== undefined) data.canCustomCode = body.canCustomCode;
  if (body.canSetMaxVisits !== undefined) data.canSetMaxVisits = body.canSetMaxVisits;
  if (body.maxVisitsLimit !== undefined) data.maxVisitsLimit = body.maxVisitsLimit ? parseInt(body.maxVisitsLimit, 10) : null;
  if (body.canSetExpiration !== undefined) data.canSetExpiration = body.canSetExpiration;
  if (body.maxExpirationDays !== undefined) data.maxExpirationDays = body.maxExpirationDays ? parseInt(body.maxExpirationDays, 10) : null;
  if (body.canSetPassword !== undefined) data.canSetPassword = body.canSetPassword;
  if (body.canSetNumericPwd !== undefined) data.canSetNumericPwd = body.canSetNumericPwd;
  if (body.canSetTextPwd !== undefined) data.canSetTextPwd = body.canSetTextPwd;

  const updated = await prisma.user.update({ where: { id }, data });

  return success({
    id: updated.id,
    email: updated.email,
    name: updated.name,
    role: updated.role,
    apiKey: updated.apiKey,
    canCreatePermanent: updated.canCreatePermanent,
    canCustomCode: updated.canCustomCode,
    canSetMaxVisits: updated.canSetMaxVisits,
    maxVisitsLimit: updated.maxVisitsLimit,
    canSetExpiration: updated.canSetExpiration,
    maxExpirationDays: updated.maxExpirationDays,
    canSetPassword: updated.canSetPassword,
    canSetNumericPwd: updated.canSetNumericPwd,
    canSetTextPwd: updated.canSetTextPwd,
  });
}

/** 删除用户 */
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await verifySession();
  if (!session || session.role !== "ADMIN") return error("无权访问", 403);

  const { id } = await params;

  // 检查要删除的是否是最后一个管理员
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) return error("用户不存在", 404);

  if (user.role === "ADMIN") {
    const adminCount = await prisma.user.count({ where: { role: "ADMIN" } });
    if (adminCount <= 1) return error("至少保留一个管理员账户", 400);
  }

  await prisma.user.delete({ where: { id } });
  return success({ message: "已删除" });
}
