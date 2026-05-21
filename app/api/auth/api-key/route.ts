import { prisma } from "@/lib/prisma";
import { verifySession } from "@/lib/auth";
import { verifyPassword } from "@/lib/password";
import { success, error } from "@/lib/api-utils";
import { hashApiKey, encryptApiKey, decryptApiKey, maskApiKey } from "@/lib/api-key";

/** 获取当前用户的 API Key 信息（掩码） */
export async function GET() {
  const session = await verifySession();
  if (!session) return error("未登录", 401);

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { apiKeyEncrypted: true },
  });
  if (!user || !user.apiKeyEncrypted)
    return success({ hasApiKey: false, apiKeyMasked: null });

  try {
    const fullKey = decryptApiKey(user.apiKeyEncrypted);
    return success({ hasApiKey: true, apiKeyMasked: maskApiKey(fullKey) });
  } catch {
    return success({ hasApiKey: false, apiKeyMasked: null });
  }
}

/** 生成/重置当前用户的 API Key */
export async function POST(req: Request) {
  const session = await verifySession();
  if (!session) return error("未登录", 401);

  const { password } = await req.json().catch(() => ({ password: "" }));
  if (!password) return error("请输入密码", 400);

  const user_ = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { password: true },
  });
  if (!user_) return error("用户不存在", 404);
  const valid = await verifyPassword(password, user_.password);
  if (!valid) return error("密码错误", 403);

  const key = `shorturl_${Array.from({ length: 4 }, () =>
    Math.random().toString(36).substring(2, 10)
  ).join("")}`;

  const user = await prisma.user.update({
    where: { id: session.userId },
    data: {
      apiKey: key,
      apiKeyHash: hashApiKey(key),
      apiKeyEncrypted: encryptApiKey(key),
    },
    select: { apiKey: true },
  });

  return success({ apiKey: user.apiKey });
}

/** 通过密码验证查看完整 API Key */
export async function PUT(req: Request) {
  const session = await verifySession();
  if (!session) return error("未登录", 401);

  const { password } = await req.json();
  if (!password) return error("请输入密码", 400);

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { password: true, apiKeyEncrypted: true },
  });
  if (!user || !user.apiKeyEncrypted) return error("未找到 API Key", 404);

  const valid = await verifyPassword(password, user.password);
  if (!valid) return error("密码错误", 403);

  try {
    const fullKey = decryptApiKey(user.apiKeyEncrypted);
    return success({ apiKey: fullKey });
  } catch {
    return error("解密失败，请联系管理员", 500);
  }
}

/** 删除当前用户的 API Key */
export async function DELETE() {
  const session = await verifySession();
  if (!session) return error("未登录", 401);

  await prisma.user.update({
    where: { id: session.userId },
    data: { apiKey: null, apiKeyHash: null, apiKeyEncrypted: null },
  });

  return success({ message: "API Key 已删除" });
}
