import { prisma } from "@/lib/prisma";
import { verifySession } from "@/lib/auth";
import { success, error } from "@/lib/api-utils";
import { ip2location } from "@/lib/geoip";

/** 列出当前用户的活跃设备 */
export async function GET() {
  const session = await verifySession();
  if (!session) return error("未登录", 401);

  const sessions = await prisma.session.findMany({
    where: { userId: session.userId },
    orderBy: { lastUsedAt: "desc" },
    take: 5,
    select: {
      id: true,
      jti: true,
      ipAddress: true,
      userAgent: true,
      isActive: true,
      createdAt: true,
      lastUsedAt: true,
    },
  });

  const result = sessions.map(s => ({
    ...s,
    location: ip2location(s.ipAddress || ""),
  }));
  return success(result);
}

/** 撤销指定设备（仅当前用户自己的） */
export async function DELETE(req: Request) {
  const session = await verifySession();
  if (!session) return error("未登录", 401);

  const { sessionId } = await req.json();
  if (!sessionId) return error("缺少 sessionId");

  const target = await prisma.session.findUnique({ where: { id: sessionId } });
  if (!target || target.userId !== session.userId) return error("无权操作", 403);

  // 不允许撤销当前设备
  if (target.jti === session.jti) return error("不能撤销当前设备，请使用退出登录");

  await prisma.session.update({
    where: { id: sessionId },
    data: { isActive: false },
  });

  return success({ message: "已撤销" });
}
