import { prisma } from "@/lib/prisma";
import { verifySession } from "@/lib/auth";
import { success, error } from "@/lib/api-utils";

/** 生成/重置当前用户的 API Key */
export async function POST() {
  const session = await verifySession();
  if (!session) return error("未登录", 401);

  const key = `shorturl_${Array.from({ length: 4 }, () =>
    Math.random().toString(36).substring(2, 10)
  ).join("")}`;

  const user = await prisma.user.update({
    where: { id: session.userId },
    data: { apiKey: key },
    select: { apiKey: true },
  });

  return success({ apiKey: user.apiKey });
}

/** 删除当前用户的 API Key */
export async function DELETE() {
  const session = await verifySession();
  if (!session) return error("未登录", 401);

  await prisma.user.update({
    where: { id: session.userId },
    data: { apiKey: null },
  });

  return success({ message: "API Key 已删除" });
}
