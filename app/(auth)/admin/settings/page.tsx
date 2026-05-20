"use client";

import { useEffect, useState } from "react";
import { Settings, Trash2, Globe, Plus, X, ShieldCheck, Lock, FileCode, CheckCircle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { CodeEditor } from "@/components/ui/code-editor";
import { useToast } from "@/components/ui/toast";
import { Dialog } from "@/components/ui/dialog";

interface Domain {
  id: string;
  domain: string;
  isActive: boolean;
  enableHttps: boolean;
}

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [domains, setDomains] = useState<Domain[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [newDomain, setNewDomain] = useState("");
  const [newDomainHttps, setNewDomainHttps] = useState(true);
  const [adding, setAdding] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; domain: string; totalLinks: number; permanentLinks: number } | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const DEFAULT_TEMPLATE = "return `链接：${obj.url}${obj.password ? `\\n密码：${obj.password}` : ''}`;";
  const [copyTemplateCode, setCopyTemplateCode] = useState(DEFAULT_TEMPLATE);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [templateError, setTemplateError] = useState<string | null>(null);
  const { toast } = useToast();

  const fetchData = async () => {
    try {
      const [sr, dr] = await Promise.all([
        fetch("/api/admin/settings"),
        fetch("/api/admin/domains"),
      ]);
      const sd = await sr.json();
      if (sd.ok) { setSettings(sd.data); if (sd.data.copy_template) setCopyTemplateCode(sd.data.copy_template); }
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
        body: JSON.stringify({ domain: newDomain.trim(), enableHttps: newDomainHttps }),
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

  const toggleDomainHttps = async (id: string, current: boolean) => {
    const r = await fetch(`/api/admin/domains/${id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enableHttps: !current }),
    });
    if (r.ok) {
      setDomains(p => p.map(d => d.id === id ? { ...d, enableHttps: !current } : d));
      toast("已更新", "success");
    }
  };

  const deleteDomain = async (id: string, domain: string) => {
    const r = await fetch(`/api/admin/domains/${id}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    const d = await r.json();
    if (d.ok && d.data?.requiresConfirm) {
      setDeleteTarget({ id, domain, totalLinks: d.data.totalLinks, permanentLinks: d.data.permanentLinks });
      setDeleteConfirmText("");
    } else if (d.ok) {
      setDomains(p => p.filter(d => d.id !== id));
      toast("已删除", "success");
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const r = await fetch(`/api/admin/domains/${deleteTarget.id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmed: true }),
      });
      const d = await r.json();
      if (d.ok) {
        setDomains(p => p.filter(x => x.id !== deleteTarget.id));
        setDeleteTarget(null);
        toast("已删除", "success");
      } else toast(d.error || "删除失败", "error");
    } catch { toast("网络错误", "error"); }
    finally { setDeleting(false); }
  };

  const runCleanup = async () => {
    const r = await fetch("/api/cleanup");
    const d = await r.json();
    if (d.ok) toast(d.data?.message || "清理完成", "success");
    else toast("清理失败", "error");
  };

  const saveTemplate = async () => {
    setSavingTemplate(true);
    try {
      const r = await fetch("/api/admin/settings", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ copy_template: copyTemplateCode }),
      });
      const d = await r.json();
      if (d.ok) { setSettings(p => ({ ...p, copy_template: copyTemplateCode })); toast("模板已保存", "success"); }
      else toast(d.error || "保存失败", "error");
    } catch { toast("网络错误", "error"); }
    finally { setSavingTemplate(false); }
  };

  const resetTemplate = async () => {
    setCopyTemplateCode(DEFAULT_TEMPLATE);
    setSavingTemplate(true);
    try {
      const r = await fetch("/api/admin/settings", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ copy_template: DEFAULT_TEMPLATE }),
      });
      const d = await r.json();
      if (d.ok) { setSettings(p => ({ ...p, copy_template: DEFAULT_TEMPLATE })); toast("已重置为默认模板", "success"); }
      else toast(d.error || "重置失败", "error");
    } catch { toast("网络错误", "error"); }
    finally { setSavingTemplate(false); }
  };

  if (loading) return <div className="flex items-center justify-center py-16"><p className="text-zinc-400">加载中...</p></div>;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">系统设置</h1>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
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
                <div className="flex flex-1 items-center gap-2">
                  <Input value={newDomain} onChange={e => setNewDomain(e.target.value)}
                    placeholder="example.com" className="flex-1"
                    onKeyDown={e => e.key === "Enter" && addDomain()} />
                  <label className="flex shrink-0 cursor-pointer items-center gap-1 text-xs text-zinc-500">
                    <input type="checkbox" checked={newDomainHttps} onChange={e => setNewDomainHttps(e.target.checked)} className="h-3.5 w-3.5 rounded" />
                    HTTPS
                  </label>
                </div>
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
                      <div className="flex items-center gap-2 text-xs text-zinc-400">
                        <Lock size={11} />
                        <span className="w-8 mr-1">{d.enableHttps ? "HTTPS" : "HTTP"}</span>
                        <Switch checked={d.enableHttps} onCheckedChange={() => toggleDomainHttps(d.id, d.enableHttps)} />
                      </div>
                      <Switch checked={d.isActive} onCheckedChange={() => toggleDomain(d.id, d.isActive)} />
                      <button onClick={() => deleteDomain(d.id, d.domain)} className="p-1 text-zinc-400 hover:text-red-500">
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* 默认域名 */}
        <Card className={settings.multi_domain_enabled !== "true" ? "opacity-50" : ""}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Globe size={18} />默认域名</CardTitle>
            <CardDescription>未指定自定义域名的短链接将使用此域名</CardDescription>
          </CardHeader>
          <CardContent>
            <div>
              <p className="mb-1 text-sm font-medium text-zinc-700 dark:text-zinc-300">域名</p>
              <Select
                value={settings.default_domain && settings.default_domain !== "" ? settings.default_domain : "__none__"}
                onValueChange={val => {
                  const domain = val === "__none__" ? "" : val;
                  const matched = domains.find(d => d.domain === domain);
                  const https = matched ? matched.enableHttps : true;
                  setSaving(true);
                  fetch("/api/admin/settings", {
                    method: "PATCH", headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ default_domain: domain, default_domain_https: String(https) }),
                  }).then(r => r.json()).then(d => { if (d.ok) { setSettings(p => ({ ...p, default_domain: domain, default_domain_https: String(https) })); } }).finally(() => setSaving(false));
                }}
                placeholder="不设置"
                options={[
                  { value: "__none__", label: "无" },
                  ...domains.map(d => ({ value: d.domain, label: d.domain })),
                ]}
                disabled={settings.multi_domain_enabled !== "true" || saving}
              />
            </div>
          </CardContent>
        </Card>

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

      {/* 复制模板 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><FileCode size={18} />复制模板</CardTitle>
          <CardDescription>自定义复制短链接时写入剪贴板的格式。使用 JavaScript 编写，可用变量 obj 包含 url、password、shortCode、originalUrl 等信息，return 一个字符串。</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            可用变量: <code className="rounded bg-zinc-100 px-1 dark:bg-zinc-800">obj.url</code> (完整短链接),{" "}
            <code className="rounded bg-zinc-100 px-1 dark:bg-zinc-800">obj.password</code>,{" "}
            <code className="rounded bg-zinc-100 px-1 dark:bg-zinc-800">obj.shortCode</code>,{" "}
            <code className="rounded bg-zinc-100 px-1 dark:bg-zinc-800">obj.originalUrl</code>,{" "}
            <code className="rounded bg-zinc-100 px-1 dark:bg-zinc-800">obj.name</code>,{" "}
            <code className="rounded bg-zinc-100 px-1 dark:bg-zinc-800">obj.note</code>
          </p>
          <CodeEditor value={copyTemplateCode} onChange={setCopyTemplateCode} onError={setTemplateError} />
          <div className="flex items-center justify-between">
            <Button variant="outline" size="sm" onClick={resetTemplate} disabled={savingTemplate}>
              <RotateCcw size={14} />重置
            </Button>
            <Button size="sm" onClick={saveTemplate} disabled={savingTemplate || !!templateError}>
              <CheckCircle size={14} />{savingTemplate ? "保存中..." : "保存模板"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog open={!!deleteTarget} onOpenChange={open => { if (!open) { setDeleteTarget(null); setDeleteConfirmText(""); }}} title="删除域名" description={`确定要删除域名 ${deleteTarget?.domain ?? ""} 吗？`}>
        <div className="space-y-4 py-2">
          <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-200">
            <p>该域名下共有 <strong>{deleteTarget?.totalLinks ?? 0}</strong> 个短链接，其中 <strong>{deleteTarget?.permanentLinks ?? 0}</strong> 个为永久链接。</p>
            <p className="mt-1">删除域名后，其下所有链接也将被删除。</p>
          </div>
          <div>
            <p className="mb-1 text-sm text-zinc-600 dark:text-zinc-400">请输入 <strong>确认删除</strong> 以继续：</p>
            <Input value={deleteConfirmText} onChange={e => setDeleteConfirmText(e.target.value)}
              placeholder="确认删除" />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => { setDeleteTarget(null); setDeleteConfirmText(""); }} disabled={deleting}>取消</Button>
            <Button variant="destructive" onClick={confirmDelete} disabled={deleteConfirmText !== "确认删除" || deleting}>{deleting ? "删除中..." : "确认删除"}</Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
