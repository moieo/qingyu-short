"use client";

import { BarChart3, Link as LinkIcon, Settings, Users, Cog } from "lucide-react";
import { usePathname } from "next/navigation";
import NextLink from "next/link";

interface SidebarProps {
  userRole: string;
}

export function Sidebar({ userRole }: SidebarProps) {
  const pathname = usePathname();

  const isActive = (href: string) => {
    if (href === "/dashboard") return pathname === "/dashboard";
    if (href === "/admin") return pathname === "/admin";
    return pathname.startsWith(href);
  };

  const mainNav = [
    { href: "/dashboard/overview", label: "概览", icon: BarChart3 },
    { href: "/dashboard", label: "链接", icon: LinkIcon },
    { href: "/dashboard/settings", label: "设置", icon: Settings },
  ];

  const adminNav = userRole === "ADMIN" ? [
    { href: "/admin", label: "用户管理", icon: Users },
    { href: "/admin/settings", label: "系统设置", icon: Cog },
  ] : [];

  return (
    <aside className="hidden md:flex md:flex-col md:w-56 md:fixed md:left-0 md:top-14 md:h-[calc(100vh-56px)] md:border-r md:border-zinc-200 md:bg-white md:z-20 md:dark:border-zinc-700 md:dark:bg-zinc-900">
      <nav className="flex-1 space-y-1 px-3 py-4">
        <p className="px-3 pb-1 text-xs font-medium text-zinc-400 uppercase tracking-wider">主菜单</p>
        {mainNav.map((item) => {
          const active = isActive(item.href);
          return (
            <NextLink key={item.href} href={item.href}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                active ? "bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100" : "text-zinc-500 hover:bg-zinc-50 hover:text-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              }`}>
              <item.icon size={18} />{item.label}
            </NextLink>
          );
        })}

        {adminNav.length > 0 && (
          <>
            <p className="mt-6 px-3 pb-1 text-xs font-medium text-zinc-400 uppercase tracking-wider">管理</p>
            {adminNav.map((item) => {
              const active = isActive(item.href);
              return (
                <NextLink key={item.href} href={item.href}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    active ? "bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100" : "text-zinc-500 hover:bg-zinc-50 hover:text-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                  }`}>
                  <item.icon size={18} />{item.label}
                </NextLink>
              );
            })}
          </>
        )}
      </nav>
    </aside>
  );
}
