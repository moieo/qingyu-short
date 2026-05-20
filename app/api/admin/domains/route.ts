import { prisma } from "@/lib/prisma";
import { verifySession } from "@/lib/auth";
import { success, error } from "@/lib/api-utils";

/** 获取域名列表 */
export async function GET() {
  const session = await verifySession();
  if (!session || session.role !== "ADMIN") return error("无权访问", 403);

  const domains = await prisma.domain.findMany({
    orderBy: { createdAt: "desc" },
  });
  return success(domains);
}

/** 添加域名 */
export async function POST(req: Request) {
  const session = await verifySession();
  if (!session || session.role !== "ADMIN") return error("无权访问", 403);

  const { domain, enableHttps } = await req.json();
  if (!domain) return error("域名不能为空");

  const clean = domain.replace(/^https?:\/\//, "").replace(/\/$/, "");
  if (!clean.includes(".")) return error("无效的域名");

  const existing = await prisma.domain.findUnique({ where: { domain: clean } });
  if (existing) return error("域名已存在");

  const created = await prisma.domain.create({
    data: { domain: clean, enableHttps: enableHttps !== false },
  });
  return success(created, 201);
}
