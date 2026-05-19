"use client";

import { useEffect, useState } from "react";
import { Users, Trash2, Shield, Key, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";

interface UserData {
  id: string;
  email: string;
  name: string;
  role: string;
  apiKey: string | null;
  canCreatePermanent: boolean;
  canCustomCode: boolean;
  canSetMaxVisits: boolean;
  maxVisitsLimit: number | null;
  canSetExpiration: boolean;
  maxExpirationDays: number | null;
  canSetPassword: boolean;
  canSetNumericPwd: boolean;
  canSetTextPwd: boolean;
  createdAt: string;
  _count: { shortUrls: number };
}

export default function AdminPage() {
  const [users, setUsers] = useState<UserData[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [resetPwdTarget, setResetPwdTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [resetPwdValue, setResetPwdValue] = useState("");
  const [resetting, setResetting] = useState(false);
  const [permTarget, setPermTarget] = useState<UserData | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [permForm, setPermForm] = useState<Record<string, any>>({});
  const [savingPerm, setSavingPerm] = useState(false);

  const [newEmail, setNewEmail] = useState("");
  const [newName, setNewName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState("USER");
  const [newPermanent, setNewPermanent] = useState(false);
  const [creating, setCreating] = useState(false);

  const { toast } = useToast();

  const fetchUsers = async () => {
    try {
      const r = await fetch("/api/admin/users");
      const d = await r.json();
      if (d.ok) setUsers(d.data);
    } catch {
      toast("获取用户列表失败", "error");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    fetchUsers(); // eslint-disable-line react-hooks/set-state-in-effect
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleDelete = async (id: string) => {
    const r = await fetch(`/api/admin/users/${id}`, { method: "DELETE" });
    const d = await r.json();
    if (d.ok) {
      setUsers((p) => p.filter((u) => u.id !== id));
      toast("已删除", "success");
    } else toast(d.error || "删除失败", "error");
    setDeleteTarget(null);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const r = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: newEmail,
          name: newName,
          password: newPassword,
          role: newRole,
          canCreatePermanent: newPermanent,
        }),
      });
      const d = await r.json();
      if (d.ok) {
        setUsers((p) => [d.data, ...p]);
        setShowCreate(false);
        setNewEmail("");
        setNewName("");
        setNewPassword("");
        setNewRole("USER");
        setNewPermanent(false);
        toast("创建成功", "success");
      } else toast(d.error || "创建失败", "error");
    } catch {
      toast("网络错误", "error");
    } finally {
      setCreating(false);
    }
  };

  const toggleRole = async (user: UserData) => {
    const nr = user.role === "ADMIN" ? "USER" : "ADMIN";
    const r = await fetch(`/api/admin/users/${user.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: nr }),
    });
    if (r.ok) {
      setUsers((p) =>
        p.map((u) => (u.id === user.id ? { ...u, role: nr } : u)),
      );
      toast("已更新", "success");
    }
  };

  const handleResetPassword = async () => {
    if (!resetPwdTarget || !resetPwdValue) return;
    setResetting(true);
    try {
      const r = await fetch(`/api/admin/users/${resetPwdTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: resetPwdValue }),
      });
      if (r.ok) {
        toast("密码已重置", "success");
        setResetPwdTarget(null);
        setResetPwdValue("");
      } else toast("重置失败", "error");
    } catch {
      toast("网络错误", "error");
    } finally {
      setResetting(false);
    }
  };

  const openPerm = (user: UserData) => {
    setPermTarget(user);
    setPermForm({ ...user });
  };

  const savePerms = async () => {
    if (!permTarget) return;
    setSavingPerm(true);
    try {
      const r = await fetch(`/api/admin/users/${permTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(permForm),
      });
      const d = await r.json();
      if (d.ok) {
        setUsers((p) =>
          p.map((u) => (u.id === permTarget.id ? { ...u, ...d.data } : u)),
        );
        setPermTarget(null);
        toast("权限已更新", "success");
      } else toast(d.error || "更新失败", "error");
    } catch {
      toast("网络错误", "error");
    } finally {
      setSavingPerm(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">
          用户管理
        </h1>
        <Button onClick={() => setShowCreate(true)}>
          <Users size={16} />
          创建用户
        </Button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i}>
              <CardContent>
                <div className="h-20 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <>
          {/* 桌面表格 */}
          <div className="hidden overflow-x-auto md:block">
            <Card>
              <CardContent className="p-0">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-zinc-200 dark:border-zinc-700">
                      <th className="px-4 py-3 text-left font-medium text-zinc-500">
                        用户
                      </th>
                      <th className="px-4 py-3 text-left font-medium text-zinc-500">
                        角色
                      </th>
                      <th className="px-4 py-3 text-left font-medium text-zinc-500">
                        链接数
                      </th>
                      <th className="px-4 py-3 text-left font-medium text-zinc-500">
                        API
                      </th>
                      <th className="px-4 py-3 text-right font-medium text-zinc-500">
                        操作
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((user) => (
                      <tr
                        key={user.id}
                        className="border-b border-zinc-100 dark:border-zinc-800"
                      >
                        <td className="px-4 py-3">
                          <p className="font-medium text-zinc-900 dark:text-zinc-100">
                            {user.name}
                          </p>
                          <p className="text-xs text-zinc-500">{user.email}</p>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${user.role === "ADMIN" ? "bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-200" : "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"}`}
                          >
                            {user.role === "ADMIN" ? "管理员" : "用户"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-zinc-600 dark:text-zinc-400">
                          {user._count.shortUrls}
                        </td>
                        <td className="px-4 py-3">
                          {user.apiKey ? (
                            <span className="text-xs text-green-600">
                              已启用
                            </span>
                          ) : (
                            <span className="text-xs text-zinc-400">
                              未启用
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => toggleRole(user)}
                              title="切换角色"
                            >
                              <Shield size={16} />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => openPerm(user)}
                              title="权限设置"
                            >
                              <Settings size={16} />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => {
                                setResetPwdTarget({
                                  id: user.id,
                                  name: user.name,
                                });
                                setResetPwdValue("");
                              }}
                              title="重置密码"
                            >
                              <Key size={16} />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setDeleteTarget(user.id)}
                            >
                              <Trash2 size={16} className="text-red-500" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </div>

          {/* 移动端卡片 */}
          <div className="space-y-2 md:hidden">
            {users.map((user) => (
              <Card
                key={user.id}
                className="active:scale-[0.99] transition-transform"
              >
                <CardContent className="p-4 pt-5">
                  <div className="flex items-start justify-between">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-zinc-900 dark:text-zinc-100">
                        {user.name}
                      </p>
                      <p className="text-xs text-zinc-500 truncate">
                        {user.email}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 ml-2 inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${user.role === "ADMIN" ? "bg-purple-100 text-purple-700" : "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"}`}
                    >
                      {user.role === "ADMIN" ? "管理员" : "用户"}
                    </span>
                  </div>
                  <div className="mt-2 text-xs text-zinc-500">
                    链接: {user._count.shortUrls} | API:{" "}
                    {user.apiKey ? "已启用" : "未启用"}
                  </div>
                  <div className="mt-3 flex items-center gap-1 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => toggleRole(user)}
                    >
                      <Shield size={14} />
                      {user.role === "ADMIN" ? "降级" : "升级"}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openPerm(user)}
                    >
                      <Settings size={14} />
                      权限
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setResetPwdTarget({ id: user.id, name: user.name });
                        setResetPwdValue("");
                      }}
                    >
                      <Key size={14} />
                      密码
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDeleteTarget(user.id)}
                      className="text-red-500"
                    >
                      <Trash2 size={14} />
                      删除
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}

      {/* 创建用户 */}
      <Dialog open={showCreate} onOpenChange={setShowCreate} title="创建新用户">
        <form onSubmit={handleCreate} className="space-y-4">
          <Input
            id="new-email"
            label="邮箱"
            type="email"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            required
          />
          <Input
            id="new-name"
            label="姓名"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            required
          />
          <Input
            id="new-password"
            label="密码"
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
          />
          <div className="flex items-center gap-2">
            <span className="text-sm">角色</span>
            <Select
              value={newRole}
              onValueChange={setNewRole}
              options={roleOptions}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowCreate(false)}
            >
              取消
            </Button>
            <Button type="submit" disabled={creating}>
              {creating ? "创建中..." : "创建"}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* 权限设置 */}
      <Dialog
        open={!!permTarget}
        onOpenChange={(o) => !o && setPermTarget(null)}
        title={`权限设置 - ${permTarget?.name || ""}`}
      >
        {permTarget && (
          <div className="space-y-4">
            <p className="text-xs text-zinc-400">
              控制用户在创建短链接时可使用的功能
            </p>
            <div className="space-y-3">
              <Switch
                id="perm-permanent"
                checked={!!permForm.canCreatePermanent}
                onCheckedChange={(v) => setPermForm((p) => ({ ...p, canCreatePermanent: v }))}
                label="允许创建永久链接"
              />
              <Switch
                id="perm-custom"
                checked={!!permForm.canCustomCode}
                onCheckedChange={(v) =>
                  setPermForm((p) => ({ ...p, canCustomCode: v }))
                }
                label="自定义短码"
              />
              <Switch
                id="perm-visits"
                checked={!!permForm.canSetMaxVisits}
                onCheckedChange={(v) =>
                  setPermForm((p) => ({ ...p, canSetMaxVisits: v }))
                }
                label="访问次数上限"
              />
              {!!permForm.canSetMaxVisits && (
                <Input
                  id="perm-visits-limit"
                  label="上限值"
                  type="number"
                  min={1}
                  placeholder="留空不限制"
                  value={String(permForm.maxVisitsLimit || "")}
                  onChange={(e) =>
                    setPermForm((p) => ({
                      ...p,
                      maxVisitsLimit: e.target.value || null,
                    }))
                  }
                />
              )}
              <Switch
                id="perm-exp"
                checked={!!permForm.canSetExpiration}
                onCheckedChange={(v) =>
                  setPermForm((p) => ({ ...p, canSetExpiration: v }))
                }
                label="有效期设置"
              />
              {permForm.canSetExpiration && (
                <Input
                  id="perm-exp-days"
                  label="最大天数"
                  type="number"
                  min={1}
                  placeholder="留空不限制"
                  value={String(permForm.maxExpirationDays || "")}
                  onChange={(e) =>
                    setPermForm((p) => ({
                      ...p,
                      maxExpirationDays: e.target.value || null,
                    }))
                  }
                />
              )}
              <Switch
                id="perm-pwd"
                checked={!!permForm.canSetPassword}
                onCheckedChange={(v) =>
                  setPermForm((p) => ({ ...p, canSetPassword: v }))
                }
                label="密码保护"
              />
              {permForm.canSetPassword && (
                <>
                  <Switch
                    id="perm-num-pwd"
                    checked={!!permForm.canSetNumericPwd}
                    onCheckedChange={(v) =>
                      setPermForm((p) => ({ ...p, canSetNumericPwd: v }))
                    }
                    label="数字密码"
                  />
                  <Switch
                    id="perm-text-pwd"
                    checked={!!permForm.canSetTextPwd}
                    onCheckedChange={(v) =>
                      setPermForm((p) => ({ ...p, canSetTextPwd: v }))
                    }
                    label="文本密码"
                  />
                </>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setPermTarget(null)}>
                取消
              </Button>
              <Button onClick={savePerms} disabled={savingPerm}>
                {savingPerm ? "保存中..." : "保存"}
              </Button>
            </div>
          </div>
        )}
      </Dialog>

      {/* 重置密码 */}
      <Dialog
        open={!!resetPwdTarget}
        onOpenChange={(o) => !o && setResetPwdTarget(null)}
        title={`重置 ${resetPwdTarget?.name || ""} 的密码`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleResetPassword();
          }}
          className="space-y-4"
        >
          <Input
            id="reset-pwd"
            label="新密码"
            type="password"
            placeholder="输入新密码"
            value={resetPwdValue}
            onChange={(e) => setResetPwdValue(e.target.value)}
            required
            minLength={4}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setResetPwdTarget(null)}>
              取消
            </Button>
            <Button type="submit" disabled={resetting}>
              {resetting ? "重置中..." : "确认重置"}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* 删除 */}
      <Dialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="确认删除"
        description="删除用户同时会删除其所有短链接，确定吗？"
      >
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDeleteTarget(null)}>
            取消
          </Button>
          <Button
            variant="destructive"
            onClick={() => deleteTarget && handleDelete(deleteTarget)}
          >
            删除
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
