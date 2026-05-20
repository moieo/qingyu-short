"use client";

import { LogOut } from "lucide-react";
import { Button } from "../ui/button";
import { ThemeToggle } from "../ui/theme-toggle";

interface HeaderProps {
  userName: string;
  onLogout: () => void;
}

export function Header({ userName, onLogout }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/80 backdrop-blur dark:border-zinc-700 dark:bg-zinc-950/80">
      <div className="mx-auto flex h-14 items-center justify-between px-4 md:px-6">
        <span className="text-lg font-bold text-zinc-900 dark:text-zinc-100">晴雨短网址</span>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <span className="hidden text-sm text-zinc-500 dark:text-zinc-400 sm:inline">{userName}</span>
          <Button variant="ghost" size="icon" onClick={onLogout} title="退出登录">
            <LogOut size={16} />
          </Button>
        </div>
      </div>
    </header>
  );
}
