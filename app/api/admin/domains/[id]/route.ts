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
  const body = await req.json();
  const data: Record<string, unknown> = {};
  if (typeof body.isActive === "boolean") data.isActive = body.isActive;
  if (typeof body.enableHttps === "boolean") data.enableHttps = body.enableHttps;
  const updated = await prisma.domain.update({
    where: { id },
    data,
  });
  return success(updated);
}

/** 删除域名 */
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await verifySession();
  if (!session || session.role !== "ADMIN") return error("无权访问", 403);
  const { id } = await params;

  const body = await req.json().catch(() => ({}));

  const domainRecord = await prisma.domain.findUnique({ where: { id } });
  if (!domainRecord) return error("域名不存在", 404);

  const totalLinks = await prisma.shortUrl.count({ where: { domainId: id } });
  const permanentLinks = await prisma.shortUrl.count({
    where: { domainId: id, expiresAt: null },
  });

  if (!body.confirmed) {
    return success({ totalLinks, permanentLinks, requiresConfirm: true });
  }

  await prisma.shortUrl.deleteMany({ where: { domainId: id } });
  await prisma.domain.delete({ where: { id } });
  return success({ message: "已删除" });
}
