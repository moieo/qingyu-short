import { prisma } from "@/lib/prisma";
import { verifySession } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { success, error } from "@/lib/api-utils";
import { decryptApiKey, maskApiKey } from "@/lib/api-key";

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
  if (!user || user.deletedAt) return error("用户不存在", 404);

  const data: Record<string, unknown> = {};
  if (body.name !== undefined) data.name = body.name;
  if (body.password) data.password = await hashPassword(body.password);
  if (body.canCreatePermanent !== undefined) data.canCreatePermanent = body.canCreatePermanent;
  if (body.canCustomCode !== undefined) data.canCustomCode = body.canCustomCode;
  if (body.canSetMaxVisits !== undefined) data.canSetMaxVisits = body.canSetMaxVisits;
  if (body.maxVisitsLimit !== undefined) data.maxVisitsLimit = body.maxVisitsLimit ? parseInt(body.maxVisitsLimit, 10) : null;
  if (body.canSetExpiration !== undefined) data.canSetExpiration = body.canSetExpiration;
  if (body.maxExpirationDays !== undefined) data.maxExpirationDays = body.maxExpirationDays ? parseInt(body.maxExpirationDays, 10) : null;
  if (body.canSetPassword !== undefined) data.canSetPassword = body.canSetPassword;
  if (body.canSetNumericPwd !== undefined) data.canSetNumericPwd = body.canSetNumericPwd;
  if (body.canSetTextPwd !== undefined) data.canSetTextPwd = body.canSetTextPwd;
  if (body.canFullEdit !== undefined) data.canFullEdit = body.canFullEdit;
  if (body.allowedDomains !== undefined) data.allowedDomains = body.allowedDomains;

  // 角色变更时检查是否唯一管理员
  if (body.role !== undefined && body.role !== user.role) {
    if (user.role === "ADMIN" && body.role !== "ADMIN") {
      const adminCount = await prisma.user.count({ where: { role: "ADMIN", deletedAt: null } });
      if (adminCount <= 1) return error("至少保留一个管理员账户", 400);
    }
    data.role = body.role;
  }

  const updated = await prisma.user.update({ where: { id }, data });

  return success({
    id: updated.id,
    email: updated.email,
    name: updated.name,
    role: updated.role,
    apiKeyMasked: updated.apiKeyEncrypted ? (() => { try { return maskApiKey(decryptApiKey(updated.apiKeyEncrypted!)); } catch { return null; } })() : null,
    canCreatePermanent: updated.canCreatePermanent,
    canCustomCode: updated.canCustomCode,
    canSetMaxVisits: updated.canSetMaxVisits,
    maxVisitsLimit: updated.maxVisitsLimit,
    canSetExpiration: updated.canSetExpiration,
    maxExpirationDays: updated.maxExpirationDays,
    canSetPassword: updated.canSetPassword,
    canSetNumericPwd: updated.canSetNumericPwd,
    canSetTextPwd: updated.canSetTextPwd,
    canFullEdit: updated.canFullEdit,
    allowedDomains: updated.allowedDomains,
  });
}

/** 软删除用户（标记 deletedAt） */
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await verifySession();
  if (!session || session.role !== "ADMIN") return error("无权访问", 403);

  const { id } = await params;
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) return error("用户不存在", 404);
  if (user.deletedAt) return error("用户已被删除", 400);

  if (user.role === "ADMIN") {
    const adminCount = await prisma.user.count({ where: { role: "ADMIN", deletedAt: null } });
    if (adminCount <= 1) return error("至少保留一个管理员账户", 400);
  }

  // 软删除：标记 deletedAt，停用 API Key，撤销所有活跃会话
  await Promise.all([
    prisma.user.update({
      where: { id },
      data: { deletedAt: new Date(), apiKey: null, apiKeyHash: null, apiKeyEncrypted: null },
    }),
    prisma.session.updateMany({
      where: { userId: id, isActive: true },
      data: { isActive: false },
    }),
  ]);

  return success({ message: "用户已标记删除，30天后自动清理" });
}

/** 永久删除用户 */
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await verifySession();
  if (!session || session.role !== "ADMIN") return error("无权访问", 403);

  const { id } = await params;
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) return error("用户不存在", 404);
  // 未软删除的用户不允许直接永久删除（防止误操作）
  if (!user.deletedAt) return error("请先标记删除后再执行永久删除", 400);

  // 级联删除会删除用户的所有关联数据
  await prisma.user.delete({ where: { id } });
  return success({ message: "用户及所有相关数据已永久删除" });
}

/** 恢复已删除用户 */
export async function PUT(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await verifySession();
  if (!session || session.role !== "ADMIN") return error("无权访问", 403);

  const { id } = await params;
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) return error("用户不存在", 404);
  if (!user.deletedAt) return error("用户未被删除", 400);

  await prisma.user.update({
    where: { id },
    data: { deletedAt: null },
  });

  return success({ message: "用户已恢复" });
}
