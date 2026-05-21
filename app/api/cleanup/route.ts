import { prisma } from "@/lib/prisma";
import { verifySession } from "@/lib/auth";
import { success, error } from "@/lib/api-utils";

/**
 * 系统清理任务
 * GET /api/cleanup
 * 1. 清理过期短链接
 * 2. 永久删除标记删除超过30天的用户及其所有数据
 * 需管理员权限
 */
export async function GET() {
  const session = await verifySession();
  if (!session || session.role !== "ADMIN") return error("无权访问", 403);

  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { key: "auto_cleanup_enabled" },
    });
    if (setting?.value !== "true") {
      return success({ skipped: true, message: "自动清理已关闭" });
    }

    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 3600000);

    // 清理过期短链接
    const expiredUrls = await prisma.shortUrl.deleteMany({
      where: { expiresAt: { not: null, lte: now }, isActive: true },
    });

    // 清理达到访问上限的短链接
    const exhausted = await prisma.$executeRaw`
      DELETE FROM short_urls
      WHERE max_visits IS NOT NULL AND visit_count >= max_visits
    `;

    // 永久删除标记删除超过30天的用户（级联删除关联数据）
    const expiredUsers = await prisma.user.findMany({
      where: { deletedAt: { not: null, lte: thirtyDaysAgo } },
      select: { id: true },
    });

    let deletedUsers = 0;
    for (const user of expiredUsers) {
      await prisma.user.delete({ where: { id: user.id } });
      deletedUsers++;
    }

    const parts: string[] = [];
    if (expiredUrls.count > 0) parts.push(`已清理 ${expiredUrls.count} 条过期链接`);
    if (exhausted > 0) parts.push(`已清理 ${exhausted} 条达到访问上限的链接`);
    if (deletedUsers > 0) parts.push(`已永久删除 ${deletedUsers} 个过期用户`);
    if (parts.length === 0) parts.push("无需要清理的数据");

    return success({ message: parts.join("；") });
  } catch {
    return error("清理失败", 500);
  }
}
