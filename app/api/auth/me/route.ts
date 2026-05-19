import { prisma } from "@/lib/prisma";
import { verifySession } from "@/lib/auth";
import { success, error } from "@/lib/api-utils";

export async function GET() {
  const session = await verifySession();
  if (!session) return error("未登录", 401);

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, email: true, name: true, role: true, apiKey: true, canCreatePermanent: true, canCustomCode: true, canSetMaxVisits: true, maxVisitsLimit: true, canSetExpiration: true, maxExpirationDays: true, canSetPassword: true, canSetNumericPwd: true, canSetTextPwd: true },
  });
  if (!user) return error("用户不存在", 404);

  return success(user);
}
