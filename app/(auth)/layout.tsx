"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Header } from "@/components/layout/header";
import { Sidebar } from "@/components/layout/sidebar";
import { MobileNav } from "@/components/layout/mobile-nav";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<{ name: string; role: string } | null>(null);
  const [redirecting, setRedirecting] = useState(false);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    fetch("/api/auth/me")
      .then(r => r.json())
      .then(data => {
        if (data.ok) {
          if (pathname.startsWith("/admin") && data.data.role !== "ADMIN") {
            setRedirecting(true);
            setTimeout(() => router.replace("/dashboard"), 1500);
            return;
          }
          setUser(data.data);
        } else router.replace("/login");
      });
  }, [router, pathname]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
  };

  if (redirecting) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-zinc-50 dark:bg-zinc-950">
        <p className="text-lg font-medium text-zinc-700 dark:text-zinc-300">无权访问管理页面</p>
        <p className="text-sm text-zinc-500">正在跳转至控制台…</p>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950">
      <Header userName={user.name} onLogout={handleLogout} />
      <Sidebar userRole={user.role} />
      <main className="flex-1 min-w-0 px-4 py-5 pb-20 sm:px-6 md:pl-60 md:px-8 md:py-6 md:pb-6">{children}</main>
      <MobileNav role={user.role} />
    </div>
  );
}
