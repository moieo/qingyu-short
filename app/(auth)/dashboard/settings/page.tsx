"use client";

import { useEffect, useState } from "react";
import {
  Key, RefreshCw, Trash2, Lock, Eye, EyeOff,
  Smartphone, Monitor, Globe, X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import NextLink from "next/link";

interface Session {
  id: string;
  jti: string;
  ipAddress: string | null;
  userAgent: string | null;
  isActive: boolean;
  createdAt: string;
  lastUsedAt: string;
  location: string;
}

function parseUA(ua: string | null): { browser: string; os: string; device: string } {
  if (!ua) return { browser: "未知", os: "未知", device: "未知" };
  const browser = ua.includes("Chrome") && !ua.includes("Edg") && !ua.includes("OPR") ? "Chrome"
    : ua.includes("Firefox") ? "Firefox"
    : ua.includes("Safari") && !ua.includes("Chrome") ? "Safari"
    : ua.includes("Edg") ? "Edge"
    : ua.includes("OPR") || ua.includes("Opera") ? "Opera"
    : ua.includes("QQBrowser") || ua.includes("QQ/") ? "QQ浏览器"
    : ua.includes("UCBrowser") || ua.includes("UCWEB") ? "UC浏览器"
    : "其他";
  const os = ua.includes("Windows") ? "Windows"
    : ua.includes("Mac OS") && !ua.includes("HarmonyOS") ? "macOS"
    : ua.includes("Android") && (ua.includes("HarmonyOS") || ua.includes("Harmony")) ? "HarmonyOS"
    : ua.includes("Android") ? "Android"
    : ua.includes("iPhone") || ua.includes("iPad") || ua.includes("iOS") ? "iOS"
    : ua.includes("Linux") ? "Linux"
    : ua.includes("CrOS") || ua.includes("Chrome OS") ? "ChromeOS"
    : "其他";
  const device = ua.includes("Mobile") || ua.includes("Phone") || ua.includes("iPad") ? "手机" : "电脑";
  return { browser, os, device };
}

export default function SettingsPage() {
  const [apiKeyMasked, setApiKeyMasked] = useState("");
  const [apiKeyFull, setApiKeyFull] = useState("");
  const [hasApiKey, setHasApiKey] = useState(false);
  const [loading, setLoading] = useState(true);
  const [generatedKey, setGeneratedKey] = useState("");
  const [showGeneratedDialog, setShowGeneratedDialog] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showRegenDialog, setShowRegenDialog] = useState(false);
  const [regenPassword, setRegenPassword] = useState("");
  const [regenError, setRegenError] = useState("");
  const [showRevealDialog, setShowRevealDialog] = useState(false);
  const [revealPassword, setRevealPassword] = useState("");
  const [revealError, setRevealError] = useState("");
  const [revealing, setRevealing] = useState(false);
  const [revealedFullKey, setRevealedFullKey] = useState("");
  const [currentPwd, setCurrentPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [confirmPwd, setConfirmPwd] = useState("");
  const [changingPwd, setChangingPwd] = useState(false);
  const [showPwds, setShowPwds] = useState(false);
  const [pwdError, setPwdError] = useState("");
  const [sessions, setSessions] = useState<Session[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);

  const { toast } = useToast();

  const fetchUser = async () => {
    try {
      const r = await fetch("/api/auth/me");
      const d = await r.json();
      if (d.ok) {
        setHasApiKey(!!d.data.apiKeyMasked);
        setApiKeyMasked(d.data.apiKeyMasked || "");
        setApiKeyFull("");
      }
    } catch { toast("获取信息失败", "error"); }
    finally { setLoading(false); }
  };

  const fetchSessions = async () => {
    try {
      const r = await fetch("/api/auth/sessions");
      const d = await r.json();
      if (d.ok) setSessions(d.data);
    } catch { /* ignore */ }
    finally { setSessionsLoading(false); }
  };

  useEffect(() => { fetchUser(); fetchSessions(); // eslint-disable-line react-hooks/set-state-in-effect
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const generateApiKey = async () => {
    setRegenError("");
    if (!regenPassword) { setRegenError("请输入密码"); return; }
    setRegenerating(true);
    try {
      const r = await fetch("/api/auth/api-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: regenPassword }),
      });
      const d = await r.json();
      if (d.ok) {
        setHasApiKey(true);
        setGeneratedKey(d.data.apiKey);
        setShowGeneratedDialog(true);
        setShowRegenDialog(false);
        setRegenPassword("");
        toast("API Key 已生成", "success");
      }
      else setRegenError(d.error || "生成失败");
    } catch { setRegenError("网络错误"); }
    finally { setRegenerating(false); }
  };

  const deleteApiKey = async () => {
    try {
      const r = await fetch("/api/auth/api-key", { method: "DELETE" });
      const d = await r.json();
      if (d.ok) { setHasApiKey(false); setApiKeyMasked(""); setApiKeyFull(""); setShowDeleteConfirm(false); toast("API Key 已删除", "success"); }
    } catch { toast("删除失败", "error"); }
  };

  const revealFullKey = async () => {
    setRevealError("");
    if (!revealPassword) { setRevealError("请输入密码"); return; }
    setRevealing(true);
    try {
      const r = await fetch("/api/auth/api-key", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: revealPassword }),
      });
      const d = await r.json();
      if (d.ok) { setRevealedFullKey(d.data.apiKey); setRevealPassword(""); }
      else setRevealError(d.error || "验证失败");
    } catch { setRevealError("网络错误"); }
    finally { setRevealing(false); }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError("");
    if (!currentPwd || !newPwd || !confirmPwd) { setPwdError("请填写所有字段"); return; }
    if (newPwd.length < 4) { setPwdError("新密码至少 4 位"); return; }
    if (newPwd !== confirmPwd) { setPwdError("两次密码不一致"); return; }
    setChangingPwd(true);
    try {
      const r = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: currentPwd, newPassword: newPwd }),
      });
      const d = await r.json();
      if (d.ok) { toast("密码已更新", "success"); setCurrentPwd(""); setNewPwd(""); setConfirmPwd(""); }
      else setPwdError(d.error || "修改失败");
    } catch { setPwdError("网络错误"); }
    finally { setChangingPwd(false); }
  };

  const revokeSession = async (sessionId: string) => {
    const r = await fetch("/api/auth/sessions", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId }),
    });
    const d = await r.json();
    if (d.ok) { setSessions(p => p.map(s => s.id === sessionId ? { ...s, isActive: false } : s)); toast("已撤销", "success"); }
    else toast(d.error || "撤销失败", "error");
  };

  if (loading) return <div className="flex items-center justify-center py-16"><p className="text-zinc-400">加载中...</p></div>;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">账户设置</h1>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 左列 */}
        <div className="space-y-6">
          {/* 修改密码 */}
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Lock size={18} />修改密码</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={handleChangePassword} className="space-y-4">
                <Input id="cur-pwd" label="当前密码" type={showPwds ? "text" : "password"}
                  value={currentPwd} onChange={e => setCurrentPwd(e.target.value)} placeholder="输入当前密码" />
                <Input id="new-pwd" label="新密码" type={showPwds ? "text" : "password"}
                  value={newPwd} onChange={e => setNewPwd(e.target.value)} placeholder="至少 4 位" />
                <Input id="confirm-pwd" label="确认新密码" type={showPwds ? "text" : "password"}
                  value={confirmPwd} onChange={e => setConfirmPwd(e.target.value)} placeholder="再次输入新密码" />
                <label className="flex items-center gap-2 text-sm text-zinc-500 cursor-pointer">
                  <input type="checkbox" checked={showPwds} onChange={e => setShowPwds(e.target.checked)} className="h-4 w-4 rounded" />
                  {showPwds ? <EyeOff size={14} /> : <Eye size={14} />} 显示密码
                </label>
                {pwdError && <p className="text-sm text-red-500">{pwdError}</p>}
                <Button type="submit" disabled={changingPwd}>{changingPwd ? "修改中..." : "修改密码"}</Button>
              </form>
            </CardContent>
          </Card>

          {/* API 文档入口 */}
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Key size={18} />API 文档</CardTitle></CardHeader>
            <CardContent>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                查看完整的 API 接口文档，包括认证、短链接 CRUD、API Key 接入和管理后台接口。
              </p>
              <NextLink href="/api-docs" target="_blank"
                className="mt-3 inline-flex h-10 items-center rounded-md bg-zinc-900 px-4 text-sm font-medium text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200">
                查看 API 文档 →
              </NextLink>
            </CardContent>
          </Card>
        </div>

        {/* 右列 */}
        <div className="space-y-6">
          {/* API Key */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Key size={18} />API Key</CardTitle>
              <CardDescription>通过 HTTP API 创建短链接</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {hasApiKey || apiKeyFull ? (
                <div className="flex items-center gap-2">
                  <Input value={apiKeyMasked} readOnly className="font-mono text-xs flex-1" />
                  <Button variant="outline" size="sm" onClick={() => setShowRevealDialog(true)}>
                    <Eye size={14} />
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setShowRegenDialog(true)}>
                    <RefreshCw size={14} />
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setShowDeleteConfirm(true)}>
                    <Trash2 size={14} className="text-red-500" />
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Input value="" readOnly className="font-mono text-xs flex-1" placeholder="尚未生成 API Key" />
                  <Button variant="outline" size="sm" onClick={() => setShowRegenDialog(true)}>
                    <RefreshCw size={14} />
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* 活跃设备 */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Monitor size={18} />活跃设备</CardTitle>
              <CardDescription>管理登录过您账户的设备</CardDescription>
            </CardHeader>
            <CardContent>
              {sessionsLoading ? (
                <p className="text-sm text-zinc-400">加载中...</p>
              ) : sessions.length === 0 ? (
                <p className="text-sm text-zinc-400">暂无记录</p>
              ) : (
                <div className="space-y-3">
                  {sessions.map(s => {
                    const info = parseUA(s.userAgent);
                    return (
                      <div key={s.id} className={`flex items-center gap-3 rounded-lg border p-3 text-sm ${
                        s.isActive ? "border-zinc-200 dark:border-zinc-700" : "border-zinc-100 opacity-50 dark:border-zinc-800"
                      }`}>
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-800">
                          {info.device === "手机" ? <Smartphone size={16} /> : <Monitor size={16} />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-zinc-900 dark:text-zinc-100">
                            {info.browser} / {info.os}
                            {!s.isActive && <span className="ml-2 text-xs text-zinc-400">(已退出)</span>}
                          </p>
                          <p className="truncate text-xs text-zinc-500">
                            <Globe size={10} className="inline mr-0.5" />
                            {s.location || s.ipAddress || "未知"}
                            <span className="ml-2">{new Date(s.lastUsedAt).toLocaleString("zh-CN")}</span>
                          </p>
                        </div>
                        {s.isActive && (
                          <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0"
                            onClick={() => revokeSession(s.id)} title="撤销该设备">
                            <X size={14} className="text-red-500" />
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={showGeneratedDialog} onOpenChange={setShowGeneratedDialog}
        title="API Key 已生成" description="请立即复制并妥善保管，关闭后不再显示完整 Key">
        <div className="space-y-4">
          <Input value={generatedKey} readOnly className="font-mono text-xs text-center" />
          <p className="text-xs text-zinc-400 text-center">关闭对话框后 Key 将隐藏，需验证密码方可查看</p>
          <div className="flex justify-center gap-2">
            <Button onClick={() => { navigator.clipboard.writeText(generatedKey); setShowGeneratedDialog(false); setGeneratedKey(""); fetchUser(); toast("已复制", "success"); }}>复制</Button>
            <Button variant="outline" onClick={() => { setShowGeneratedDialog(false); setGeneratedKey(""); fetchUser(); }}>稍后复制</Button>
          </div>
        </div>
      </Dialog>

      <Dialog open={showRegenDialog} onOpenChange={(open) => {
        if (!open) { setRegenPassword(""); setRegenError(""); }
        setShowRegenDialog(open);
      }}
        title="重新生成 API Key"
        description="需要验证您的登录密码。重新生成后旧的 Key 将立即失效，请确保已更新使用此 Key 的集成。">
        <div className="space-y-4">
          <Input type="password" value={regenPassword} onChange={e => setRegenPassword(e.target.value)}
            placeholder="请输入密码" />
          {regenError && <p className="text-sm text-red-500">{regenError}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => { setShowRegenDialog(false); setRegenPassword(""); setRegenError(""); }}>取消</Button>
            <Button onClick={generateApiKey} disabled={regenerating}>{regenerating ? "生成中..." : "确认"}</Button>
          </div>
        </div>
      </Dialog>

      <Dialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}
        title="确认删除 API Key" description="删除后需要使用此 Key 的集成将失效，确定吗？">
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setShowDeleteConfirm(false)}>取消</Button>
          <Button variant="destructive" onClick={deleteApiKey}>删除</Button>
        </div>
      </Dialog>

      <Dialog open={showRevealDialog} onOpenChange={(open) => {
        if (!open) { setRevealedFullKey(""); setRevealPassword(""); setRevealError(""); }
        setShowRevealDialog(open);
      }}
        title={revealedFullKey ? "完整 API Key" : "验证身份"}
        description={revealedFullKey ? "请复制并妥善保管" : "请输入您的登录密码以查看完整的 API Key"}>
        {revealedFullKey ? (
          <div className="space-y-4">
            <Input value={revealedFullKey} readOnly className="font-mono text-xs" />
            <div className="flex justify-center gap-2">
              <Button onClick={() => { navigator.clipboard.writeText(revealedFullKey); toast("已复制", "success"); }}>复制</Button>
              <Button variant="outline" onClick={() => { setShowRevealDialog(false); setRevealedFullKey(""); }}>关闭</Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <Input type="password" value={revealPassword} onChange={e => setRevealPassword(e.target.value)}
              placeholder="请输入密码" />
            {revealError && <p className="text-sm text-red-500">{revealError}</p>}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => { setShowRevealDialog(false); setRevealPassword(""); setRevealError(""); }}>取消</Button>
              <Button onClick={revealFullKey} disabled={revealing}>{revealing ? "验证中..." : "确认"}</Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
