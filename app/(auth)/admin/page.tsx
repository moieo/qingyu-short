"use client";

import { useEffect, useState } from "react";
import { Users, Trash2, Key, Settings, RotateCcw, AlertTriangle, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";

interface UserData {
  id: string; email: string; name: string; role: string;
  apiKey: string | null;
  canCreatePermanent: boolean; canCustomCode: boolean;
  canSetMaxVisits: boolean; maxVisitsLimit: number | null;
  canSetExpiration: boolean; maxExpirationDays: number | null;
  canSetPassword: boolean; canSetNumericPwd: boolean; canSetTextPwd: boolean;
  canFullEdit: boolean;
  allowedDomains: string | null;
  deletedAt: string | null;
  createdAt: string;
  _count: { shortUrls: number };
}

export default function AdminPage() {
  const [users, setUsers] = useState<UserData[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [pageSize, setPageSize] = useState("50");
  const [showCreate, setShowCreate] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState<{ id: string; action: "softdelete" | "permanent" | "restore" } | null>(null);
  const [resetPwdTarget, setResetPwdTarget] = useState<{ id: string; name: string } | null>(null);
  const [resetPwdValue, setResetPwdValue] = useState("");
  const [resetting, setResetting] = useState(false);
  const [permTarget, setPermTarget] = useState<UserData | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [permForm, setPermForm] = useState<Record<string, any>>({});
  const [savingPerm, setSavingPerm] = useState(false);
  const [showDeleted, setShowDeleted] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  const [newEmail, setNewEmail] = useState("");
  const [newName, setNewName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState("USER");
  const [creating, setCreating] = useState(false);
  const [allDomains, setAllDomains] = useState<{ domain: string }[]>([]);
  const { toast } = useToast();

  const fetchUsers = async (opts?: { deleted?: boolean; q?: string; p?: number; ps?: string }) => {
    const params = new URLSearchParams();
    if (opts?.deleted ?? showDeleted) params.set("deleted", "1");
    if (opts?.q ?? searchQuery) params.set("q", opts?.q ?? searchQuery);
    params.set("page", String(opts?.p ?? page));
    params.set("pageSize", opts?.ps ?? pageSize);
    try {
      const r = await fetch(`/api/admin/users?${params}`);
      const d = await r.json();
      if (d.ok) { setUsers(d.data.items); setTotalPages(d.data.totalPages); setTotalItems(d.data.total); setPage(d.data.page); }
    } catch { toast("获取用户列表失败", "error"); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    fetchUsers(); // eslint-disable-line react-hooks/set-state-in-effect
    fetch("/api/admin/domains").then(r => r.json()).then(d => { if (d.ok) setAllDomains(d.data); }).catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { fetchUsers({ deleted: showDeleted, p: 1 }); // eslint-disable-line react-hooks/set-state-in-effect
  }, [showDeleted, pageSize]); // eslint-disable-line react-hooks/exhaustive-deps

  const doAction = async (id: string, action: string) => {
    setActionLoading(true);
    try {
      let method = "DELETE";
      let url = `/api/admin/users/${id}`;
      if (action === "permanent") { method = "POST"; url += ""; } // POST to same URL = permanent
      else if (action === "restore") { method = "PUT"; }

      const r = await fetch(url, { method });
      const d = await r.json();
      if (d.ok) {
        if (action === "softdelete") {
          setUsers(p => p.map(u => u.id === id ? { ...u, deletedAt: new Date().toISOString(), apiKey: null } : u));
          toast("用户已标记删除，30天后自动清理", "success");
        } else if (action === "permanent") {
          setUsers(p => p.filter(u => u.id !== id));
          toast("用户及所有数据已永久删除", "success");
        } else if (action === "restore") {
          setUsers(p => p.map(u => u.id === id ? { ...u, deletedAt: null } : u));
          toast("用户已恢复", "success");
        }
      } else toast(d.error || "操作失败", "error");
    } catch { toast("网络错误", "error"); }
    finally { setActionLoading(false); setConfirmTarget(null); }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault(); setCreating(true);
    try {
      const r = await fetch("/api/admin/users", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: newEmail, name: newName, password: newPassword, role: newRole }) });
      const d = await r.json();
      if (d.ok) { setUsers(p => [d.data, ...p]); setShowCreate(false); setNewEmail(""); setNewName(""); setNewPassword(""); setNewRole("USER"); toast("创建成功", "success"); }
      else toast(d.error || "创建失败", "error");
    } catch { toast("网络错误", "error"); } finally { setCreating(false); }
  };

  const handleResetPassword = async () => {
    if (!resetPwdTarget || !resetPwdValue) return;
    setResetting(true);
    try {
      const r = await fetch(`/api/admin/users/${resetPwdTarget.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: resetPwdValue }) });
      if (r.ok) { toast("密码已重置", "success"); setResetPwdTarget(null); setResetPwdValue(""); }
      else toast("重置失败", "error");
    } catch { toast("网络错误", "error"); } finally { setResetting(false); }
  };

  const openPerm = (user: UserData) => { setPermTarget(user); setPermForm({ ...user }); };

  const savePerms = async () => {
    if (!permTarget) return; setSavingPerm(true);
    try {
      const r = await fetch(`/api/admin/users/${permTarget.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(permForm) });
      const d = await r.json();
      if (d.ok) { setUsers(p => p.map(u => u.id === permTarget.id ? { ...u, ...d.data } : u)); setPermTarget(null); toast("权限已更新", "success"); }
      else toast(d.error || "更新失败", "error");
    } catch { toast("网络错误", "error"); } finally { setSavingPerm(false); }
  };

  const isDeleted = (u: UserData) => !!u.deletedAt;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">用户管理</h1>
        <Button onClick={() => setShowCreate(true)}><Users size={16} />创建用户</Button>
      </div>

      {/* 搜索 + 切换显示已删除 */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <input type="text" value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter") fetchUsers({ q: searchQuery }); }}
            placeholder="搜索用户名称或邮箱..." className="h-9 w-full rounded-md border border-zinc-300 bg-white pl-3 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-400 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-100" />
        </div>
        <Button variant="secondary" size="sm" onClick={() => fetchUsers({ q: searchQuery })}>搜索</Button>
        {searchQuery && <Button variant="ghost" size="sm" onClick={() => { setSearchQuery(""); fetchUsers({ q: "" }); }}>清除</Button>}
        <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
          <input type="checkbox" checked={showDeleted} onChange={e => setShowDeleted(e.target.checked)} className="h-4 w-4 rounded" />
          已删除
        </label>
      </div>

      {loading ? (
        <div className="space-y-3 pt-4">{Array.from({ length: 3 }).map((_, i) => (
          <Card key={i}><CardContent><div className="h-16 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" /></CardContent></Card>
        ))}</div>
      ) : (
        <>
          {/* 桌面表格 */}
          <div className="hidden overflow-x-auto md:block">
            <Card><CardContent className="p-0">
              <table className="w-full text-sm">
                <thead><tr className="border-b border-zinc-200 dark:border-zinc-700">
                  <th className="px-4 py-3 text-left font-medium text-zinc-500">用户</th>
                  <th className="px-4 py-3 text-left font-medium text-zinc-500">角色</th>
                  <th className="px-4 py-3 text-left font-medium text-zinc-500">链接数</th>
                  <th className="px-4 py-3 text-left font-medium text-zinc-500">API</th>
                  <th className="px-4 py-3 text-right font-medium text-zinc-500">操作</th>
                </tr></thead>
                <tbody>{users.map(user => {
                  const deleted = isDeleted(user);
                  return (
                  <tr key={user.id} className={`border-b border-zinc-100 dark:border-zinc-800 ${deleted ? "opacity-50" : ""}`}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-zinc-900 dark:text-zinc-100">{user.name}</p>
                      <p className="text-xs text-zinc-500">{user.email}</p>
                      {deleted && <p className="text-xs text-red-400 mt-0.5">已删除 {new Date(user.deletedAt!).toLocaleDateString("zh-CN")}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${user.role === "ADMIN" ? "bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-200" : "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"}`}>
                        {user.role === "ADMIN" ? "管理员" : "用户"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-zinc-600 dark:text-zinc-400">{user._count.shortUrls}</td>
                    <td className="px-4 py-3">
                      {user.apiKey ? <span className="text-xs text-green-600">已启用</span> : <span className="text-xs text-zinc-400">未启用</span>}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {deleted ? (
                          <>
                            <Button variant="ghost" size="icon" onClick={() => setConfirmTarget({ id: user.id, action: "restore" })} title="恢复用户">
                              <RotateCcw size={16} className="text-green-500" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => setConfirmTarget({ id: user.id, action: "permanent" })} title="永久删除">
                              <AlertTriangle size={16} className="text-red-500" />
                            </Button>
                          </>
                          ) : (
                          <>
                            <Button variant="ghost" size="icon" onClick={() => openPerm(user)} title="权限设置"><Settings size={16} /></Button>
                            <Button variant="ghost" size="icon" onClick={() => { setResetPwdTarget({ id: user.id, name: user.name }); setResetPwdValue(""); }} title="重置密码"><Key size={16} /></Button>
                            <Button variant="ghost" size="icon" onClick={() => setConfirmTarget({ id: user.id, action: "softdelete" })}><Trash2 size={16} className="text-red-500" /></Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>);
                })}</tbody>
              </table>
            </CardContent></Card>
          </div>

          {/* 移动端卡片 */}
          <div className="space-y-2 md:hidden">
            {users.map(user => {
              const deleted = isDeleted(user);
              return (
              <Card key={user.id} className={`active:scale-[0.99] transition-transform ${deleted ? "opacity-50" : ""}`}>
                <CardContent className="p-4 pt-5">
                  <div className="flex items-start justify-between">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-zinc-900 dark:text-zinc-100">{user.name}</p>
                      <p className="text-xs text-zinc-500 truncate">{user.email}</p>
                      {deleted && <p className="text-xs text-red-400">已删除 {new Date(user.deletedAt!).toLocaleDateString("zh-CN")}</p>}
                    </div>
                    <span className={`shrink-0 ml-2 inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${user.role === "ADMIN" ? "bg-purple-100 text-purple-700" : "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"}`}>
                      {user.role === "ADMIN" ? "管理员" : "用户"}
                    </span>
                  </div>
                  <div className="mt-2 text-xs text-zinc-500">链接: {user._count.shortUrls} | API: {user.apiKey ? "已启用" : "未启用"}</div>
                  <div className="mt-3 flex items-center gap-1 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                    {deleted ? (
                      <>
                        <Button variant="ghost" size="sm" onClick={() => setConfirmTarget({ id: user.id, action: "restore" })} className="text-green-500"><RotateCcw size={14} />恢复</Button>
                        <Button variant="ghost" size="sm" onClick={() => setConfirmTarget({ id: user.id, action: "permanent" })} className="text-red-500"><AlertTriangle size={14} />永久删除</Button>
                      </>
                      ) : (
                      <>
                        <Button variant="ghost" size="sm" onClick={() => openPerm(user)}><Settings size={14} />权限</Button>
                        <Button variant="ghost" size="sm" onClick={() => { setResetPwdTarget({ id: user.id, name: user.name }); setResetPwdValue(""); }}><Key size={14} />密码</Button>
                        <Button variant="ghost" size="sm" onClick={() => setConfirmTarget({ id: user.id, action: "softdelete" })} className="text-red-500"><Trash2 size={14} />删除</Button>
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>);
            })}
          </div>
        </>
      )}

      {/* 分页 */}
      {totalItems > 0 && (
      <div className="flex items-center justify-center gap-2 flex-nowrap">
        {totalItems > 0 && <><Button variant="outline" size="sm" disabled={page <= 1} onClick={() => fetchUsers({ p: page - 1 })}>上一页</Button>
        {Array.from({ length: totalPages }, (_, i) => i + 1).filter(p => {
          if (p === 1 || p === totalPages) return true;
          if (Math.abs(p - page) <= 1) return true;
          return false;
        }).reduce((acc: (number | "...")[], p, idx, arr) => {
          if (idx > 0 && p - arr[idx - 1] > 1) acc.push("...");
          acc.push(p);
          return acc;
        }, []).map((p, i) =>
          p === "..." ? (
            <span key={`e${i}`} className="text-xs text-zinc-400">...</span>
          ) : (
            <Button key={p} variant={p === page ? "default" : "outline"} size="sm"
              onClick={() => fetchUsers({ p })} className="min-w-[32px]">{p}</Button>
          )
        )}
        <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => fetchUsers({ p: page + 1 })}>下一页</Button></>}
        <Select value={pageSize} onValueChange={v => { setPageSize(v); setPage(1); fetchUsers({ p: 1, ps: v }); }}
          options={[
            { value: "5", label: "5条/页" }, { value: "10", label: "10条/页" },
            { value: "50", label: "50条/页" }, { value: "100", label: "100条/页" },
            { value: "200", label: "200条/页" }, { value: "300", label: "300条/页" },
            { value: "500", label: "500条/页" },
          ]} className="w-32 shrink-0" />
      </div>
      )}

      {/* 创建用户 */}
      <Dialog open={showCreate} onOpenChange={setShowCreate} title="创建新用户">
        <form onSubmit={handleCreate} className="space-y-4">
          <Input id="new-email" label="邮箱" type="email" value={newEmail} onChange={e => setNewEmail(e.target.value)} required />
          <Input id="new-name" label="姓名" value={newName} onChange={e => setNewName(e.target.value)} required />
          <Input id="new-password" label="密码" type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} required />
          <div className="flex items-center gap-2"><span className="whitespace-nowrap text-sm">角色</span><Select value={newRole} onValueChange={setNewRole} className="flex-1" options={roleOptions} /></div>
          <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setShowCreate(false)}>取消</Button><Button type="submit" disabled={creating}>{creating ? "创建中..." : "创建"}</Button></div>
        </form>
      </Dialog>

      {/* 权限设置 */}
      <Dialog open={!!permTarget} onOpenChange={o => !o && setPermTarget(null)} title={`权限设置 - ${permTarget?.name || ""}`}>
        {permTarget && <div className="space-y-4">
          <div className="flex items-center justify-between rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5 dark:border-zinc-700 dark:bg-zinc-800">
            <div>
              <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">管理员</p>
              <p className="text-xs text-zinc-500">拥有全部权限，可访问管理后台</p>
            </div>
            <Switch checked={permForm.role === "ADMIN"} onCheckedChange={v => setPermForm(p => ({...p, role: v ? "ADMIN" : "USER"}))} />
          </div>
          <p className="text-xs text-zinc-400">控制用户在创建短链接时可使用的功能</p>
          <div className="space-y-3">
            <Switch id="perm-permanent" checked={!!permForm.canCreatePermanent} onCheckedChange={v => setPermForm(p => ({...p, canCreatePermanent: v}))} label="允许创建永久链接" />
            <Switch id="perm-custom" checked={!!permForm.canCustomCode} onCheckedChange={v => setPermForm(p => ({...p, canCustomCode: v}))} label="自定义短码" />
            <Switch id="perm-visits" checked={!!permForm.canSetMaxVisits} onCheckedChange={v => setPermForm(p => ({...p, canSetMaxVisits: v}))} label="访问次数上限" />
            {!!permForm.canSetMaxVisits && <Input id="perm-visits-limit" label="上限值" type="number" min={1} placeholder="留空不限制" value={String(permForm.maxVisitsLimit || "")} onChange={e => setPermForm(p => ({...p, maxVisitsLimit: e.target.value || null}))} />}
            <Switch id="perm-exp" checked={!!permForm.canSetExpiration} onCheckedChange={v => setPermForm(p => ({...p, canSetExpiration: v}))} label="有效期设置" />
            {permForm.canSetExpiration && <Input id="perm-exp-days" label="最大天数" type="number" min={1} placeholder="留空不限制" value={String(permForm.maxExpirationDays || "")} onChange={e => setPermForm(p => ({...p, maxExpirationDays: e.target.value || null}))} />}
            <Switch id="perm-pwd" checked={!!permForm.canSetPassword} onCheckedChange={v => setPermForm(p => ({...p, canSetPassword: v}))} label="密码保护" />
            {!!permForm.canSetPassword && <><Switch id="perm-num-pwd" checked={!!permForm.canSetNumericPwd} onCheckedChange={v => setPermForm(p => ({...p, canSetNumericPwd: v}))} label="数字密码" /><Switch id="perm-text-pwd" checked={!!permForm.canSetTextPwd} onCheckedChange={v => setPermForm(p => ({...p, canSetTextPwd: v}))} label="文本密码" /></>}
            <Switch id="perm-full-edit" checked={!!permForm.canFullEdit} onCheckedChange={v => setPermForm(p => ({...p, canFullEdit: v}))} label="完整编辑（可修改过期时间/访问次数）" />
          </div>
          <p className="border-t border-zinc-200 pt-3 text-xs text-zinc-400 dark:border-zinc-700">域名权限</p>
          <div className="space-y-2">
            {allDomains.map(d => {
              let allowed: string[] = [];
              try { allowed = permForm.allowedDomains ? JSON.parse(permForm.allowedDomains) : []; } catch {}
              const checked = allowed.includes(d.domain);
              return (
                <label key={d.domain} className="flex cursor-pointer items-center gap-2 rounded-md border border-zinc-200 px-3 py-2 text-sm dark:border-zinc-700">
                  <input type="checkbox" checked={checked} onChange={e => {
                    const newAllowed = e.target.checked
                      ? [...allowed, d.domain]
                      : allowed.filter((x: string) => x !== d.domain);
                    setPermForm(p => ({...p, allowedDomains: JSON.stringify(newAllowed)}));
                  }} className="h-4 w-4 rounded" />
                  <Globe size={14} className="text-zinc-400" />
                  {d.domain}
                </label>
              );
            })}
            {allDomains.length === 0 && <p className="text-xs text-zinc-400">暂未配置域名</p>}
            {permForm.allowedDomains === "[]" && <p className="text-xs text-amber-500">未选择任何域名时用户看不到域名列表，只能使用默认域名</p>}
          </div>
          <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setPermTarget(null)}>取消</Button><Button onClick={savePerms} disabled={savingPerm}>{savingPerm ? "保存中..." : "保存"}</Button></div>
        </div>}
      </Dialog>

      {/* 重置密码 */}
      <Dialog open={!!resetPwdTarget} onOpenChange={o => !o && setResetPwdTarget(null)} title={`重置 ${resetPwdTarget?.name || ""} 的密码`}>
        <form onSubmit={e => { e.preventDefault(); handleResetPassword(); }} className="space-y-4">
          <Input id="reset-pwd" label="新密码" type="password" placeholder="输入新密码" value={resetPwdValue} onChange={e => setResetPwdValue(e.target.value)} required minLength={4} />
          <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setResetPwdTarget(null)}>取消</Button><Button type="submit" disabled={resetting}>{resetting ? "重置中..." : "确认重置"}</Button></div>
        </form>
      </Dialog>

      {/* 确认操作 */}
      <Dialog open={!!confirmTarget} onOpenChange={o => !o && setConfirmTarget(null)}
        title={confirmTarget?.action === "softdelete" ? "确认删除用户" : confirmTarget?.action === "permanent" ? "永久删除用户" : "恢复用户"}
        description={confirmTarget?.action === "softdelete" ? "用户将被标记为已删除，30天后自动清理所有数据。管理员可在30天内恢复或立即永久删除。" : confirmTarget?.action === "permanent" ? "此操作不可撤销！用户的所有数据（包括短链接）将被立即彻底删除。" : "恢复该用户的访问权限。"}
      >
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setConfirmTarget(null)}>取消</Button>
          <Button variant={confirmTarget?.action === "permanent" ? "destructive" : "default"} disabled={actionLoading}
            onClick={() => confirmTarget && doAction(confirmTarget.id, confirmTarget.action)}>
            {actionLoading ? "处理中..." : confirmTarget?.action === "softdelete" ? "确认删除" : confirmTarget?.action === "permanent" ? "永久删除" : "恢复"}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}

const roleOptions = [
  { value: "USER", label: "普通用户" },
  { value: "ADMIN", label: "管理员" },
];
