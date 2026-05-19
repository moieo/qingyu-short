"use client";

import { LogOut, Link, Settings, Shield, BarChart3 } from "lucide-react";
import { Button } from "../ui/button";
import { ThemeToggle } from "../ui/theme-toggle";
import { useRouter } from "next/navigation";

interface HeaderProps {
  userName: string;
  userRole: string;
}

export function Header({ userName, userRole }: HeaderProps) {
  const router = useRouter();

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  };

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/80 backdrop-blur dark:border-zinc-700 dark:bg-zinc-950/80">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
        <div className="flex items-center gap-2">
          <span className="text-lg font-bold text-zinc-900 dark:text-zinc-100">晴雨短网址</span>
        </div>

        {/* 桌面端导航 */}
        <nav className="hidden items-center gap-1 md:flex">
          <Button variant="ghost" size="sm" onClick={() => router.push("/dashboard/overview")}>
            <BarChart3 size={16} />概览
          </Button>
          <Button variant="ghost" size="sm" onClick={() => router.push("/dashboard")}>
            <Link size={16} />链接
          </Button>
          <Button variant="ghost" size="sm" onClick={() => router.push("/dashboard/settings")}>
            <Settings size={16} />设置
          </Button>
          {userRole === "ADMIN" && (
            <Button variant="ghost" size="sm" onClick={() => router.push("/admin")}>
              <Shield size={16} />管理
            </Button>
          )}
          <ThemeToggle />
          <div className="ml-2 flex items-center gap-2 border-l border-zinc-200 pl-3 dark:border-zinc-700">
            <span className="max-w-[120px] truncate text-sm text-zinc-500 dark:text-zinc-400">{userName}</span>
            <Button variant="ghost" size="icon" onClick={handleLogout} title="退出登录">
              <LogOut size={16} />
            </Button>
          </div>
        </nav>

        {/* 移动端：仅主题 + 退出 */}
        <div className="flex items-center gap-1 md:hidden">
          <span className="mr-1 max-w-[80px] truncate text-xs text-zinc-400">{userName}</span>
          <ThemeToggle />
          <Button variant="ghost" size="icon" onClick={handleLogout}>
            <LogOut size={16} />
          </Button>
        </div>
      </div>
    </header>
  );
}
