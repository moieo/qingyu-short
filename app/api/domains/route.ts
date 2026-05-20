import { prisma } from "@/lib/prisma";
import { verifySession } from "@/lib/auth";
import { success, error } from "@/lib/api-utils";

/** 获取当前可用的域名列表（需登录） */
export async function GET() {
  const session = await verifySession();
  if (!session) return error("未登录", 401);

  // 检查多域名功能是否开启
  const setting = await prisma.systemSetting.findUnique({ where: { key: "multi_domain_enabled" } });
  const enabled = setting?.value === "true";

  const domains = await prisma.domain.findMany({
    where: { isActive: true },
    orderBy: { createdAt: "desc" },
  });

  return success({ enabled, domains });
}
