import { prisma } from "@/lib/prisma";
import { clearSession, getCurrentJti } from "@/lib/auth";
import { success } from "@/lib/api-utils";

export async function POST() {
  const jti = await getCurrentJti();
  if (jti) {
    await prisma.session.updateMany({
      where: { jti, isActive: true },
      data: { isActive: false },
    });
  }
  await clearSession();
  return success({ message: "已登出" });
}
