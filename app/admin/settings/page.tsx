"use client";

import { useEffect, useState } from "react";
import { Settings, Trash2, Globe, Plus, X, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";

interface Domain {
  id: string;
  domain: string;
  isActive: boolean;
}

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [domains, setDomains] = useState<Domain[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [newDomain, setNewDomain] = useState("");
  const [adding, setAdding] = useState(false);
  const { toast } = useToast();

  const fetchData = async () => {
    try {
      const [sr, dr] = await Promise.all([
        fetch("/api/admin/settings"),
        fetch("/api/admin/domains"),
      ]);
      const sd = await sr.json();
      if (sd.ok) setSettings(sd.data);
      const dd = await dr.json();
      if (dd.ok) setDomains(dd.data);
    } catch { toast("获取数据失败", "error"); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); // eslint-disable-line react-hooks/set-state-in-effect
  }, [toast]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleSetting = async (key: string) => {
    const newVal = settings[key] === "true" ? "false" : "true";
    setSaving(true);
    try {
      const r = await fetch("/api/admin/settings", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [key]: newVal }),
      });
      const d = await r.json();
      if (d.ok) { setSettings(p => ({ ...p, [key]: newVal })); toast("已更新", "success"); }
    } catch { toast("保存失败", "error"); }
    finally { setSaving(false); }
  };

  const addDomain = async () => {
    if (!newDomain.trim()) return;
    setAdding(true);
    try {
      const r = await fetch("/api/admin/domains", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain: newDomain.trim() }),
      });
      const d = await r.json();
      if (d.ok) { setDomains(p => [d.data, ...p]); setNewDomain(""); toast("域名已添加", "success"); }
      else toast(d.error || "添加失败", "error");
    } catch { toast("网络错误", "error"); }
    finally { setAdding(false); }
  };

  const toggleDomain = async (id: string, current: boolean) => {
    const r = await fetch(`/api/admin/domains/${id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !current }),
    });
    if (r.ok) {
      setDomains(p => p.map(d => d.id === id ? { ...d, isActive: !current } : d));
      toast("已更新", "success");
    }
  };

  const deleteDomain = async (id: string) => {
    const r = await fetch(`/api/admin/domains/${id}`, { method: "DELETE" });
    if (r.ok) { setDomains(p => p.filter(d => d.id !== id)); toast("已删除", "success"); }
  };

  const runCleanup = async () => {
    const r = await fetch("/api/cleanup");
    const d = await r.json();
    if (d.ok) toast(d.data?.message || "清理完成", "success");
    else toast("清理失败", "error");
  };

  if (loading) return <div className="flex items-center justify-center py-16"><p className="text-zinc-400">加载中...</p></div>;

  return (
    <div className="max-w-5xl space-y-6">
      <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">系统设置</h1>

      {/* 多域名 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Globe size={18} />多域名支持</CardTitle>
          <CardDescription>开启后用户创建短链接时需从管理员指定的域名中选择</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">启用多域名</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {settings.multi_domain_enabled === "true" ? "开启：用户只能从下方列表中选择域名" : "关闭：使用任意域名访问"}
              </p>
            </div>
            <Switch checked={settings.multi_domain_enabled === "true"} onCheckedChange={() => toggleSetting("multi_domain_enabled")} disabled={saving} />
          </div>

          <div className="border-t border-zinc-200 pt-4 dark:border-zinc-700">
            <div className="flex items-center gap-2 mb-3">
              <Input value={newDomain} onChange={e => setNewDomain(e.target.value)}
                placeholder="example.com" className="flex-1"
                onKeyDown={e => e.key === "Enter" && addDomain()} />
              <Button size="sm" onClick={addDomain} disabled={adding}>
                <Plus size={14} />添加
              </Button>
            </div>
            {domains.length === 0 ? (
              <p className="text-sm text-zinc-400">暂未添加域名</p>
            ) : (
              <div className="space-y-2">
                {domains.map(d => (
                  <div key={d.id} className="flex items-center gap-2 rounded-md border border-zinc-200 px-3 py-2 dark:border-zinc-700">
                    <Globe size={14} className="shrink-0 text-zinc-400" />
                    <span className="flex-1 text-sm text-zinc-900 dark:text-zinc-100">{d.domain}</span>
                    <Switch checked={d.isActive} onCheckedChange={() => toggleDomain(d.id, d.isActive)} />
                    <button onClick={() => deleteDomain(d.id)} className="p-1 text-zinc-400 hover:text-red-500">
                      <X size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 网络安全日志 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><ShieldCheck size={18} />网络安全日志</CardTitle>
          <CardDescription>记录所有请求的安全审计日志，符合 ISO 27001 管理框架</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">启用安全日志</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                记录请求方法、路径、来源 IP、用户代理等信息，按天分文件存储
              </p>
            </div>
            <Switch checked={settings.security_log_enabled === "true"} onCheckedChange={() => toggleSetting("security_log_enabled")} disabled={saving} />
          </div>
        </CardContent>
      </Card>

      {/* 自动清理 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Settings size={18} />自动清理</CardTitle>
          <CardDescription>定期清理已过期的短链接</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">启用自动清理</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">通过 /api/cleanup 调用</p>
            </div>
            <Switch checked={settings.auto_cleanup_enabled === "true"} onCheckedChange={() => toggleSetting("auto_cleanup_enabled")} disabled={saving} />
          </div>
          <div className="border-t border-zinc-200 pt-4 dark:border-zinc-700">
            <Button variant="outline" size="sm" onClick={runCleanup}><Trash2 size={14} />立即清理</Button>
          </div>
        </CardContent>
      </Card>
      </div>
    </div>
  );
}
