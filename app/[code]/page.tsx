import { prisma } from "@/lib/prisma";
import { redirect, notFound } from "next/navigation";
import { getServerIp } from "@/lib/ip";
import { PasswordGate } from "./password-gate";

export default async function ShortCodePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;

  const url = await prisma.shortUrl.findUnique({ where: { shortCode: code } });
  if (!url || !url.isActive) notFound();

  if (url.expiresAt && new Date() > url.expiresAt) notFound();
  if (url.maxVisits && url.visitCount >= url.maxVisits) notFound();

  // 需要密码 → 渲染客户端密码验证组件
  if (url.password) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 dark:bg-zinc-950">
        <PasswordGate
          shortCode={code}
          passwordType={url.passwordType}
        />
      </div>
    );
  }

  // 无密码 → 记录访问并重定向
  const clientIp = await getServerIp();
  Promise.all([
    prisma.visit.create({
      data: { shortUrlId: url.id, ipAddress: clientIp, userAgent: "" },
    }),
    prisma.shortUrl.update({
      where: { id: url.id },
      data: { visitCount: { increment: 1 } },
    }),
  ]).catch(() => {});

  redirect(url.originalUrl);
}
