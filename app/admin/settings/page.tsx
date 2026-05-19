"use client";

import { useEffect, useState } from "react";
import { Settings, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    fetch("/api/admin/settings")
      .then(r => r.json())
      .then(d => { if (d.ok) setSettings(d.data); })
      .catch(() => toast("获取设置失败", "error"))
      .finally(() => setLoading(false));
  }, [toast]);

  const toggleSetting = async (key: string) => {
    const newVal = settings[key] === "true" ? "false" : "true";
    setSaving(true);
    try {
      const r = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [key]: newVal }),
      });
      const d = await r.json();
      if (d.ok) {
        setSettings(prev => ({ ...prev, [key]: newVal }));
        toast("已更新", "success");
      }
    } catch {
      toast("保存失败", "error");
    } finally {
      setSaving(false);
    }
  };

  const runCleanup = async () => {
    const r = await fetch("/api/cleanup");
    const d = await r.json();
    if (d.ok) toast(d.data?.message || "清理完成", "success");
    else toast("清理失败", "error");
  };

  if (loading) return <p className="text-zinc-500 py-8 text-center">加载中...</p>;

  return (
    <div className="max-w-lg space-y-6">
      <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">系统设置</h1>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Settings size={18} />自动清理</CardTitle>
          <CardDescription>定期清理已过期的短链接，释放数据库空间</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">启用自动清理</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">通过 Serverless Cron 调用 /api/cleanup</p>
            </div>
            <Switch
              checked={settings.auto_cleanup_enabled === "true"}
              onCheckedChange={() => toggleSetting("auto_cleanup_enabled")}
              disabled={saving}
            />
          </div>
          <div className="border-t border-zinc-200 pt-4 dark:border-zinc-700">
            <Button variant="outline" size="sm" onClick={runCleanup}>
              <Trash2 size={14} />立即清理过期链接
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
