"use client";

import { Link, BarChart3, Settings, Users, Cog } from "lucide-react";
import { useRouter, usePathname } from "next/navigation";

interface MobileNavProps {
  role: string;
}

export function MobileNav({ role }: MobileNavProps) {
  const router = useRouter();
  const pathname = usePathname();

  const tabs = [
    { href: "/dashboard/overview", label: "概览", icon: BarChart3 },
    { href: "/dashboard", label: "链接", icon: Link },
    ...(role === "ADMIN" ? [
      { href: "/admin", label: "用户", icon: Users },
      { href: "/admin/settings", label: "系统", icon: Cog },
    ] as const : []),
    { href: "/dashboard/settings", label: "设置", icon: Settings },
  ];

  const isActive = (href: string) => {
    if (href === "/dashboard") return pathname === "/dashboard";
    if (href === "/admin") return pathname === "/admin";
    return pathname.startsWith(href);
  };

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-zinc-200 bg-white/95 backdrop-blur dark:border-zinc-700 dark:bg-zinc-950/95 md:hidden">
      <div className="flex items-center justify-around py-1">
        {tabs.map((tab) => (
          <button key={tab.href} onClick={() => router.push(tab.href)}
            className={`flex flex-col items-center gap-0.5 px-2 py-1.5 text-xs transition-colors ${
              isActive(tab.href) ? "text-zinc-900 dark:text-zinc-100" : "text-zinc-400 dark:text-zinc-500"
            }`}>
            <tab.icon size={20} />
            <span>{tab.label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}
