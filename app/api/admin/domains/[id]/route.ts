import { prisma } from "@/lib/prisma";
import { verifySession } from "@/lib/auth";
import { success, error } from "@/lib/api-utils";

/** 更新域名 */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await verifySession();
  if (!session || session.role !== "ADMIN") return error("无权访问", 403);
  const { id } = await params;
  const { isActive } = await req.json();
  const updated = await prisma.domain.update({
    where: { id },
    data: { isActive },
  });
  return success(updated);
}

/** 删除域名 */
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await verifySession();
  if (!session || session.role !== "ADMIN") return error("无权访问", 403);
  const { id } = await params;
  await prisma.domain.delete({ where: { id } });
  return success({ message: "已删除" });
}
