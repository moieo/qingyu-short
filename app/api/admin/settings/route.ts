import { prisma } from "@/lib/prisma";
import { verifySession } from "@/lib/auth";
import { success, error } from "@/lib/api-utils";

/** 获取系统设置 */
export async function GET() {
  const session = await verifySession();
  if (!session || session.role !== "ADMIN") return error("无权访问", 403);

  const settings = await prisma.systemSetting.findMany();
  const map: Record<string, string> = {};
  for (const s of settings) map[s.key] = s.value;
  return success(map);
}

/** 更新系统设置 */
export async function PATCH(req: Request) {
  const session = await verifySession();
  if (!session || session.role !== "ADMIN") return error("无权访问", 403);

  const body = await req.json();
  const results: Record<string, string> = {};

  for (const [key, value] of Object.entries(body)) {
    if (typeof value !== "string") continue;
    await prisma.systemSetting.upsert({
      where: { key },
      update: { value },
      create: { key, value },
    });
    results[key] = value;
  }

  return success(results);
}
