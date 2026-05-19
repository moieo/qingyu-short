import { prisma } from "@/lib/prisma";
import { verifySession } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { success, error } from "@/lib/api-utils";

/** 管理员获取用户列表 */
export async function GET() {
  const session = await verifySession();
  if (!session || session.role !== "ADMIN") return error("无权访问", 403);

  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      apiKey: true,
      canCreatePermanent: true,
      canCustomCode: true,
      canSetMaxVisits: true,
      maxVisitsLimit: true,
      canSetExpiration: true,
      maxExpirationDays: true,
      canSetPassword: true,
      canSetNumericPwd: true,
      canSetTextPwd: true,
      createdAt: true,
      _count: { select: { shortUrls: true } },
    },
  });

  return success(users);
}

/** 管理员创建用户 */
export async function POST(req: Request) {
  const session = await verifySession();
  if (!session || session.role !== "ADMIN") return error("无权访问", 403);

  const { email, name, password, role, canCreatePermanent, canCustomCode, canSetMaxVisits, maxVisitsLimit, canSetExpiration, maxExpirationDays, canSetPassword, canSetNumericPwd, canSetTextPwd } = await req.json();
  if (!email || !name || !password) return error("请填写所有字段");

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return error("邮箱已被注册");

  const hashed = await hashPassword(password);
  const user = await prisma.user.create({
    data: {
      email,
      name,
      password: hashed,
      role: role || "USER",
      canCreatePermanent: canCreatePermanent || false,
      canCustomCode: canCustomCode || false,
      canSetMaxVisits: canSetMaxVisits || false,
      maxVisitsLimit: maxVisitsLimit ? parseInt(maxVisitsLimit, 10) : null,
      canSetExpiration: canSetExpiration !== false,
      maxExpirationDays: maxExpirationDays ? parseInt(maxExpirationDays, 10) : null,
      canSetPassword: canSetPassword !== false,
      canSetNumericPwd: canSetNumericPwd !== false,
      canSetTextPwd: canSetTextPwd !== false,
    },
  });

  return success(
    { id: user.id, email: user.email, name: user.name, role: user.role },
    201
  );
}
