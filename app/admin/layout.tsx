"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Header } from "@/components/layout/header";
import { MobileNav } from "@/components/layout/mobile-nav";
import { Users, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<{ name: string; role: string } | null>(null);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    fetch("/api/auth/me")
      .then(r => r.json())
      .then(data => {
        if (data.ok) {
          if (data.data.role !== "ADMIN") { router.push("/dashboard"); return; }
          setUser(data.data);
        } else router.push("/login");
      });
  }, [router]);

  if (!user) return null;

  const tabs = [
    { path: "/admin", label: "用户管理", icon: Users },
    { path: "/admin/settings", label: "系统设置", icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-zinc-50 pb-16 dark:bg-zinc-950 md:pb-0">
      <Header userName={user.name} userRole={user.role} />
      <main className="mx-auto max-w-6xl px-4 py-6">
        {/* 标签 */}
        <div className="mb-6 flex gap-1 border-b border-zinc-200 overflow-x-auto dark:border-zinc-700">
          {tabs.map(tab => (
            <Button key={tab.path} variant="ghost" onClick={() => router.push(tab.path)}
              className={`rounded-none border-b-2 whitespace-nowrap px-4 pb-3 pt-2 ${
                pathname === tab.path
                  ? "border-zinc-900 text-zinc-900 dark:border-zinc-100 dark:text-zinc-100"
                  : "border-transparent text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300"
              }`}>
              <tab.icon size={16} />{tab.label}
            </Button>
          ))}
        </div>
        {children}
      </main>
      <MobileNav role={user.role} />
    </div>
  );
}
