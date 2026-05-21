import { prisma } from "@/lib/prisma";
import { verifySession } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { success, error } from "@/lib/api-utils";
import { decryptApiKey, maskApiKey } from "@/lib/api-key";

/** 管理员获取用户列表（管理员在前，按创建时间倒序） */
export async function GET(req: Request) {
  const session = await verifySession();
  if (!session || session.role !== "ADMIN") return error("无权访问", 403);

  const url = new URL(req.url);
  const showDeleted = url.searchParams.get("deleted") === "1";
  const q = url.searchParams.get("q")?.trim();
  const page = parseInt(url.searchParams.get("page") || "1", 10);
  const pageSize = parseInt(url.searchParams.get("pageSize") || "50", 10);
  const skip = (page - 1) * pageSize;

  const where: Record<string, unknown> = showDeleted ? {} : { deletedAt: null };
  if (q) {
    where.OR = [
      { name: { contains: q } },
      { email: { contains: q } },
    ];
  }

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where: where as never,
      orderBy: [
        { role: "asc" },
        { createdAt: "desc" },
      ],
      skip,
      take: pageSize,
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        apiKeyEncrypted: true,
        canCreatePermanent: true,
        canCustomCode: true,
        canSetMaxVisits: true,
        maxVisitsLimit: true,
        canSetExpiration: true,
        maxExpirationDays: true,
        canSetPassword: true,
        canSetNumericPwd: true,
        canSetTextPwd: true,
        canFullEdit: true,
        allowedDomains: true,
        deletedAt: true,
        createdAt: true,
        _count: { select: { shortUrls: true } },
      },
    }),
    prisma.user.count({ where: where as never }),
  ]);

  const items = users.map((u) => {
    let apiKeyMasked: string | null = null;
    const encrypted = (u as { apiKeyEncrypted: string | null }).apiKeyEncrypted;
    if (encrypted) {
      try { apiKeyMasked = maskApiKey(decryptApiKey(encrypted)); }
      catch { /* 解密失败视为无效 */ }
    }
    const { apiKeyEncrypted: _, ...rest } = u as Record<string, unknown>;
    return { ...rest, apiKeyMasked };
  });

  return success({ items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) });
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
    { id: user.id, email: user.email, name: user.name, role: user.role, _count: { shortUrls: 0 } },
    201
  );
}
