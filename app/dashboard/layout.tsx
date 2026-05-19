"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Header } from "@/components/layout/header";
import { MobileNav } from "@/components/layout/mobile-nav";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<{ id: string; name: string; role: string } | null>(null);
  const router = useRouter();

  useEffect(() => {
    fetch("/api/auth/me")
      .then(r => r.json())
      .then(data => {
        if (data.ok) setUser(data.data);
        else router.push("/login");
      });
  }, [router]);

  if (!user) return null;

  return (
    <div className="min-h-screen bg-zinc-50 pb-16 dark:bg-zinc-950 md:pb-0">
      <Header userName={user.name} userRole={user.role} />
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
      <MobileNav role={user.role} />
    </div>
  );
}
