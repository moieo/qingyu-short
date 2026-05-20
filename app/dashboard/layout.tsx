"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Header } from "@/components/layout/header";
import { Sidebar } from "@/components/layout/sidebar";
import { MobileNav } from "@/components/layout/mobile-nav";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<{ id: string; name: string; role: string } | null>(null);
  const router = useRouter();

  useEffect(() => {
    fetch("/api/auth/me")
      .then(r => r.json())
      .then(data => { if (data.ok) setUser(data.data); else router.push("/login"); });
  }, [router]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  };

  if (!user) return null;

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950">
      {/* 顶部栏 */}
      <Header userName={user.name} onLogout={handleLogout} />

      {/* 侧栏固定定位，主内容区用左内边距腾出空间 */}
      <Sidebar userRole={user.role} />
      <main className="flex-1 min-w-0 px-4 py-5 pb-20 sm:px-6 md:pl-60 md:px-8 md:py-6 md:pb-6">
        {children}
      </main>

      {/* 移动端底部导航 */}
      <MobileNav role={user.role} />
    </div>
  );
}
