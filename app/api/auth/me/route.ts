import { prisma } from "@/lib/prisma";
import { verifySession } from "@/lib/auth";
import { success, error } from "@/lib/api-utils";
import { decryptApiKey, maskApiKey } from "@/lib/api-key";

export async function GET() {
  const session = await verifySession();
  if (!session) return error("未登录", 401);

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, email: true, name: true, role: true, apiKeyEncrypted: true, canCreatePermanent: true, canCustomCode: true, canSetMaxVisits: true, maxVisitsLimit: true, canSetExpiration: true, maxExpirationDays: true, canSetPassword: true, canSetNumericPwd: true, canSetTextPwd: true },
  });
  if (!user) return error("用户不存在", 404);

  const { apiKeyEncrypted, ...rest } = user;
  let apiKeyMasked = null;
  if (apiKeyEncrypted) {
    try { apiKeyMasked = maskApiKey(decryptApiKey(apiKeyEncrypted)); }
    catch { /* 解密失败视为无 Key */ }
  }

  return success({ ...rest, apiKeyMasked });
}
