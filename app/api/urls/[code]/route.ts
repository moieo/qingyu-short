import { prisma } from "@/lib/prisma";
import { verifySession } from "@/lib/auth";
import { success, error } from "@/lib/api-utils";

/** 获取单个短链接详情 */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  const session = await verifySession();
  if (!session) return error("未登录", 401);

  const { code } = await params;
  const url = await prisma.shortUrl.findUnique({
    where: { shortCode: code },
    include: {
      user: { select: { id: true, name: true, email: true } },
      visits: { orderBy: { visitedAt: "desc" }, take: 20 },
    },
  });

  if (!url) return error("未找到", 404);
  if (url.userId !== session.userId && session.role !== "ADMIN")
    return error("无权访问", 403);

  return success(url);
}

/** 更新短链接（名称、备注、目标URL、启用状态） */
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

  const body = await req.json();
  const data: Record<string, unknown> = {};
  if (body.originalUrl !== undefined) data.originalUrl = body.originalUrl;
  if (body.name !== undefined) data.name = body.name;
  if (body.note !== undefined) data.note = body.note;
  if (body.isActive !== undefined) data.isActive = body.isActive;
  if (body.maxVisits !== undefined) data.maxVisits = body.maxVisits ? parseInt(body.maxVisits, 10) : null;

  const updated = await prisma.shortUrl.update({
    where: { shortCode: code },
    data,
  });

  return success(updated);
}

/** 删除短链接 */
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  const session = await verifySession();
  if (!session) return error("未登录", 401);

  const { code } = await params;
  const url = await prisma.shortUrl.findUnique({ where: { shortCode: code } });
  if (!url) return error("未找到", 404);
  if (url.userId !== session.userId && session.role !== "ADMIN")
    return error("无权访问", 403);

  await prisma.shortUrl.delete({ where: { shortCode: code } });
  return success({ message: "已删除" });
}
