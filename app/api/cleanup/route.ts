import { prisma } from "@/lib/prisma";
import { verifySession } from "@/lib/auth";
import { success, error } from "@/lib/api-utils";

/**
 * 清理过期短网址
 * GET /api/cleanup
 * 兼容 Serverless Cron（Vercel / Next.js Cron Jobs），需管理员权限
 */
export async function GET() {
  const session = await verifySession();
  if (!session || session.role !== "ADMIN") return error("无权访问", 403);

  try {
    // 检查自动清理是否开启
    const setting = await prisma.systemSetting.findUnique({
      where: { key: "auto_cleanup_enabled" },
    });
    if (setting?.value !== "true") {
      return success({ skipped: true, message: "自动清理已关闭" });
    }

    const now = new Date();
    const result = await prisma.shortUrl.deleteMany({
      where: {
        expiresAt: { not: null, lte: now },
        isActive: true,
      },
    });

    return success({
      deletedCount: result.count,
      message: `已清理 ${result.count} 条过期记录`,
    });
  } catch {
    return error("清理失败", 500);
  }
}
