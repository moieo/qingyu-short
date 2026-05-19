import { prisma } from "@/lib/prisma";
import { verifySession } from "@/lib/auth";
import { hashPassword, generateNumericPassword } from "@/lib/password";
import { success, error } from "@/lib/api-utils";

/**
 * 修改短链接密码 — 不改变密码类型
 * PATCH /api/urls/[code]/password
 * Body (CUSTOM_TEXT):  { newPassword: "string" }
 * Body (RANDOM_NUMERIC): { regeneratePassword: true }  // 只能重新随机生成
 */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  const session = await verifySession();
  if (!session) return error("未登录", 401);

  const { code } = await params;
  const url = await prisma.shortUrl.findUnique({ where: { shortCode: code } });
  if (!url) return error("未找到", 404);
  if (url.userId !== session.userId && session.role !== "ADMIN")
    return error("无权访问", 403);

  if (url.passwordType === "NONE")
    return error("该链接没有密码保护", 400);

  const body = await req.json();

  let newPlain: string;
  if (url.passwordType === "RANDOM_NUMERIC") {
    // 随机密码只能重新随机生成
    if (!body.regeneratePassword) return error("数字密码只能重新随机生成", 400);
    newPlain = generateNumericPassword();
  } else if (url.passwordType === "CUSTOM_TEXT") {
    // 文本密码允许指定新值
    if (!body.newPassword) return error("请输入新密码", 400);
    newPlain = body.newPassword;
  } else {
    return error("不支持的密码类型", 400);
  }

  const newHash = await hashPassword(newPlain);
  await prisma.shortUrl.update({
    where: { shortCode: code },
    data: { password: newHash, plainPassword: newPlain },
  });

  return success({ plainPassword: newPlain });
}
