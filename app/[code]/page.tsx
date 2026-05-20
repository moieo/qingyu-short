import { prisma } from "@/lib/prisma";
import { redirect, notFound } from "next/navigation";
import { headers } from "next/headers";
import { getServerIp } from "@/lib/ip";
import { PasswordGate } from "./password-gate";

export default async function ShortCodePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const h = await headers();
  const host = h.get("x-real-host") || h.get("x-forwarded-host") || h.get("host") || "";

  // 按 (domain, shortCode) 查找，支持多域名隔离
  const domain = host ? host.replace(/:\d+$/, "") : null;
  const url = await prisma.shortUrl.findFirst({
    where: domain
      ? { shortCode: code, domain }
      : { shortCode: code, domain: null },
  });

  // 回退：域名匹配不到时尝试无域名记录
  if (!url && domain) {
    const fallback = await prisma.shortUrl.findFirst({
      where: { shortCode: code, domain: null },
    });
    if (fallback) {
      const ip = await getServerIp();
      Promise.all([
        prisma.visit.create({ data: { shortUrlId: fallback.id, ipAddress: ip, userAgent: "" } }),
        prisma.shortUrl.update({ where: { id: fallback.id }, data: { visitCount: { increment: 1 } } }),
      ]).catch(() => {});
      redirect(fallback.originalUrl);
    }
    notFound();
  }

  if (!url || !url.isActive) notFound();
  if (url.expiresAt && new Date() > url.expiresAt) notFound();
  if (url.maxVisits && url.visitCount >= url.maxVisits) notFound();

  if (url.password) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 dark:bg-zinc-950">
        <PasswordGate shortCode={code} passwordType={url.passwordType} />
      </div>
    );
  }

  const clientIp = await getServerIp();
  Promise.all([
    prisma.visit.create({ data: { shortUrlId: url.id, ipAddress: clientIp, userAgent: "" } }),
    prisma.shortUrl.update({ where: { id: url.id }, data: { visitCount: { increment: 1 } } }),
  ]).catch(() => {});

  redirect(url.originalUrl);
}
