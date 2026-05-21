"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import {
  Copy, Plus, Trash2, ExternalLink, Clock, Eye, Key, Power,
  Link, Activity, Lock, Search, FileText, Edit3, Check, X,
  Filter, User, AlertTriangle, Globe, RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { CardSkeleton, StatsSkeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { VisitDetail } from "@/components/visit-detail";
import { CreateUrlForm } from "./create-form";

interface ShortUrl {
  id: string; shortCode: string; domain: string | null; domainHttps?: boolean; originalUrl: string;
  name: string | null; note: string | null;
  passwordType: string; expiresAt: string | null;
  visitCount: number; remainingVisits: number | null; isActive: boolean; createdAt: string;
  user?: { id: string; name: string; email: string };
  /** 仅创建时返回，列表/详情 API 不返回此字段 */
  plainPassword?: string;
}

interface EditState { code: string; field: "name" | "note" | "originalUrl" | "expiresAt" | "remainingVisits"; value: string; }
interface UserBrief { id: string; name: string; email: string; }

function StatsCard({ icon, label, value, className = "" }: { icon: React.ReactNode; label: string; value: string | number; className?: string }) {
  return (
    <div className={`flex items-center gap-3 rounded-xl border border-zinc-200 bg-white p-3 sm:p-4 transition-shadow hover:shadow-md dark:border-zinc-700 dark:bg-zinc-900 ${className}`}>
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
        {icon}
      </div>
      <div className="min-w-0">
        <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">{label}</p>
        <p className="text-lg font-semibold text-zinc-900 sm:text-xl dark:text-zinc-100">{value}</p>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [urls, setUrls] = useState<ShortUrl[]>([]);
  const [allUsers, setAllUsers] = useState<UserBrief[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [editState, setEditState] = useState<EditState | null>(null);
  const [customDate, setCustomDate] = useState("");
  const editValueRef = useRef("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [scope, setScope] = useState("mine");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterExpiring, setFilterExpiring] = useState(false);
  const [filterUser, setFilterUser] = useState("");
  const [showDateRange, setShowDateRange] = useState(false);
  const [filterFrom, setFilterFrom] = useState("");
  const [filterTo, setFilterTo] = useState("");
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [detailCode, setDetailCode] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [canFullEdit, setCanFullEdit] = useState(false);
  const [defaultDomain, setDefaultDomain] = useState<string | null>(null);
  const [defaultDomainHttps, setDefaultDomainHttps] = useState(true);
  const [copyTemplate, setCopyTemplate] = useState<string | null>(null);
  const [pageSize, setPageSize] = useState("20");

  const { toast } = useToast();
  const fullUrl = (url: ShortUrl) => {
    const domain = url.domain || defaultDomain;
    if (domain) {
      const https = url.domain ? url.domainHttps : defaultDomainHttps;
      return `${https === false ? "http" : "https"}://${domain}`;
    }
    return typeof window !== "undefined" ? window.location.origin : "";
  };

  const buildQuery = useCallback(() => {
    const p = new URLSearchParams();
    if (searchQuery) p.set("q", searchQuery);
    if (isAdmin) p.set("scope", scope);
    if (filterStatus) p.set("status", filterStatus);
    if (filterExpiring) p.set("expiring", "true");
    if (isAdmin && filterUser) p.set("userId", filterUser);
    if (filterFrom) p.set("from", new Date(filterFrom).toISOString());
    if (filterTo) p.set("to", new Date(filterTo + "T23:59:59").toISOString());
    return p.toString();
  }, [searchQuery, isAdmin, scope, filterStatus, filterExpiring, filterUser, filterFrom, filterTo]);

  const fetchUrls = useCallback(async (p?: number, ps?: string) => {
    setLoading(true);
    const currentPage = p || page;
    try {
      const r = await fetch(`/api/urls?${buildQuery()}&page=${currentPage}&pageSize=${ps || pageSize}`);
      const d = await r.json();
      if (d.ok) { setUrls(d.data.items); setTotalPages(d.data.totalPages); setTotalItems(d.data.total); setPage(d.data.page);
        if (d.data.defaultDomain !== undefined) setDefaultDomain(d.data.defaultDomain);
        if (d.data.defaultDomainHttps !== undefined) setDefaultDomainHttps(d.data.defaultDomainHttps);
        if (d.data.copyTemplate !== undefined) setCopyTemplate(d.data.copyTemplate);
      }
    }
    catch { toast("获取链接列表失败", "error"); } finally { setLoading(false); }
  }, [buildQuery, page, pageSize, toast]);

  useEffect(() => {
    fetch("/api/auth/me").then(r => r.json()).then(d => { if (d.ok) { setIsAdmin(d.data.role === "ADMIN"); setCanFullEdit(d.data.canFullEdit || d.data.role === "ADMIN"); } });
    fetch("/api/admin/users").then(r => r.json()).then(d => { if (d.ok) setAllUsers(d.data); }).catch(() => {});
    fetchUrls(); // eslint-disable-line react-hooks/set-state-in-effect
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { fetchUrls(1); // eslint-disable-line react-hooks/set-state-in-effect
  }, [scope, filterStatus, filterExpiring, filterUser, filterFrom, filterTo]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSearch = (e: React.FormEvent) => { e.preventDefault(); fetchUrls(1); };
  const clearFilters = () => {
    setSearchQuery(""); setFilterStatus(""); setFilterExpiring(false); setFilterUser("");
    setFilterFrom(""); setFilterTo(""); setScope("mine"); fetchUrls(1);
  };

  const handleDelete = async (code: string) => {
    const r = await fetch(`/api/urls/${code}`, { method: "DELETE" });
    const d = await r.json();
    if (d.ok) { setUrls(p => p.filter(u => u.shortCode !== code)); toast("已删除", "success"); }
    else toast(d.error || "删除失败", "error");
    setDeleteTarget(null);
  };

  const handleToggleActive = async (code: string, cur: boolean) => {
    const r = await fetch(`/api/urls/${code}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ isActive: !cur }) });
    if (r.ok) { setUrls(p => p.map(u => u.shortCode === code ? { ...u, isActive: !cur } : u)); toast(cur ? "已禁用" : "已启用", "success"); }
  };

  const handleSaveEdit = async (value?: string) => {
    if (!editState) return;
    const v = value ?? editValueRef.current ?? editState.value;
    setSavingEdit(true);
    try {
      const r = await fetch(`/api/urls/${editState.code}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ [editState.field]: v }) });
      if (r.ok) {
        const d = await r.json();
        setUrls(p => p.map(u => u.shortCode === editState.code ? { ...u, [editState.field]: d.data?.[editState.field] ?? v } : u));
        setEditState(null);
        toast("保存成功", "success");
      }
      else toast("保存失败", "error");
    } catch { toast("保存失败", "error"); } finally { setSavingEdit(false); }
  };

  const startEdit = (code: string, field: EditState["field"], value: string) => setEditState({ code, field, value });

  const [now] = useState(() => Date.now());

  const isExhausted = (u: ShortUrl) => u.remainingVisits != null && u.remainingVisits <= 0;

  const isExpired = (d: string | null) => d ? new Date(d).getTime() < now : false;

  const formatDate = (d: string | null) => {
    if (!d) return "永久";
    const date = new Date(d); const now = new Date(); const diff = date.getTime() - now.getTime();
    if (diff < 0) return "已过期";
    if (diff < 3600000) return `${Math.round(diff / 60000)} 分钟后`;
    if (diff < 86400000) return `${Math.round(diff / 3600000)} 小时后`;
    return date.toLocaleDateString("zh-CN");
  };
  const stats = {
    total: urls.length,
    active: urls.filter(u => u.isActive && !isExpired(u.expiresAt)).length,
    visits: urls.reduce((s, u) => s + u.visitCount, 0),
    encrypted: urls.filter(u => u.passwordType !== "NONE").length,
    expiringSoon: urls.filter(u => u.expiresAt && !isExpired(u.expiresAt) && new Date(u.expiresAt).getTime() - now < 86400000).length,
  };

  const hasFilters = filterStatus || filterExpiring || filterUser || filterFrom || filterTo || scope === "all";

  // Inline edit field renderer
  const renderEditField = (url: ShortUrl, field: EditState["field"], label: string, Icon: typeof FileText, placeholder: string) => {
    const editing = editState?.code === url.shortCode && editState.field === field;
    if (editing) {
      return (
        <div className="flex items-center gap-1">
          <input type={field === "remainingVisits" ? "number" : "text"} value={editState!.value} onChange={e => { editValueRef.current = e.target.value; setEditState({ ...editState!, value: e.target.value }); }}
            className="h-7 flex-1 rounded-md border border-zinc-300 bg-white px-2 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-400 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100"
            autoFocus onKeyDown={e => { if (e.key === "Enter") handleSaveEdit(); if (e.key === "Escape") setEditState(null); }}
            maxLength={field === "name" || field === "note" ? 50 : undefined} />
          <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={() => handleSaveEdit()} disabled={savingEdit}><Check size={14} /></Button>
          <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={() => setEditState(null)}><X size={14} /></Button>
        </div>
      );
    }
    const value = url[field] as string | null;
    const isUrlInput = field === "originalUrl";
    return (
      <div className="group flex cursor-pointer items-center gap-1.5" onClick={() => startEdit(url.shortCode, field, value || "")}>
        <Icon size={isUrlInput ? 13 : 12} className="shrink-0 text-zinc-400" />
        {isUrlInput ? (
          <span className="truncate text-xs text-zinc-400 underline-offset-2 group-hover:underline dark:text-zinc-500">
            {value || placeholder}
          </span>
        ) : (
          <span className="text-sm text-zinc-700 dark:text-zinc-300">{value || <span className="text-zinc-400">{placeholder}</span>}</span>
        )}
        <Edit3 size={11} className="shrink-0 text-zinc-300 opacity-0 transition-opacity group-hover:opacity-100" />
      </div>
    );
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* 标题 */}
      <div className="flex items-center justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold sm:text-2xl text-zinc-900 dark:text-zinc-100">
            {scope === "all" ? "全部链接" : "我的链接"}
          </h1>
          <p className="mt-0.5 truncate text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
            {scope === "all" ? "所有用户的短链接" : "管理和创建您的短链接"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => fetchUrls(1)} title="刷新">
            <RefreshCw size={16} />
          </Button>
          <Button size="sm" className="shrink-0" onClick={() => setShowCreate(true)}>
            <Plus size={16} /><span className="hidden sm:inline">创建短链接</span><span className="sm:hidden">创建</span>
          </Button>
        </div>
      </div>

      {/* 统计 */}
      {loading ? <StatsSkeleton /> : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5 sm:gap-3">
          <StatsCard icon={<Link size={16} />} label="总链接" value={stats.total} />
          <StatsCard icon={<Activity size={16} />} label="活跃" value={stats.active} />
          <StatsCard icon={<Eye size={16} />} label="总访问" value={stats.visits} />
          <StatsCard icon={<Lock size={16} />} label="加密" value={stats.encrypted} />
          <StatsCard icon={<AlertTriangle size={16} />} label="即将过期" value={stats.expiringSoon} className="col-span-2 sm:col-span-1" />
        </div>
      )}

      {/* ===== 筛选栏 ===== */}
      <div className="rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-700 dark:bg-zinc-900">
        {/* 移动端：显示/隐藏筛选 */}
        <div className="flex items-center gap-2 sm:hidden mb-2">
          {isAdmin && (
            <div className="flex overflow-hidden rounded-md border border-zinc-300 text-xs dark:border-zinc-600">
              <button onClick={() => setScope("mine")}
                className={`px-2.5 py-1.5 ${scope === "mine" ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900" : "bg-white text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400"}`}>我的</button>
              <button onClick={() => setScope("all")}
                className={`px-2.5 py-1.5 ${scope === "all" ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900" : "bg-white text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400"}`}>全部</button>
            </div>
          )}
          <button onClick={() => setShowMobileFilters(!showMobileFilters)}
            className="ml-auto flex items-center gap-1 rounded-md border border-zinc-300 px-2.5 py-1.5 text-xs text-zinc-600 dark:border-zinc-600 dark:text-zinc-400">
            <Filter size={14} />筛选{hasFilters ? " •" : ""}
          </button>
          {hasFilters && <button onClick={clearFilters} className="text-xs text-red-500"><X size={14} /></button>}
        </div>

        {/* 搜索框（移动端始终显示） */}
        <form onSubmit={handleSearch} className={`flex gap-2 ${showMobileFilters ? "mt-2" : ""}`}>
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input type="text" placeholder="搜索..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
              className="h-9 w-full rounded-md border border-zinc-300 bg-white pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-400 dark:border-zinc-600 dark:bg-zinc-950 dark:text-zinc-100 sm:h-10" />
          </div>
          <Button type="submit" variant="secondary" size="sm"><Search size={16} /></Button>
        </form>

        {/* 桌面端筛选行 */}
        <div className="hidden sm:flex sm:flex-wrap sm:items-center sm:gap-2 sm:mt-3">
          {isAdmin && (
            <div className="flex overflow-hidden rounded-md border border-zinc-300 text-sm dark:border-zinc-600">
              <button onClick={() => setScope("mine")}
                className={`px-3 py-1.5 ${scope === "mine" ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900" : "bg-white text-zinc-600 hover:bg-zinc-100 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800"}`}>我的</button>
              <button onClick={() => setScope("all")}
                className={`px-3 py-1.5 ${scope === "all" ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900" : "bg-white text-zinc-600 hover:bg-zinc-100 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800"}`}>全部</button>
            </div>
          )}
              <Select value={filterStatus || "_all"} onValueChange={v => setFilterStatus(v === "_all" ? "" : v)}
                placeholder="状态" options={[
                  { value: "_all", label: "全部状态" }, { value: "active", label: "活跃" },
                  { value: "disabled", label: "已禁用" }, { value: "expired", label: "已过期" },
                  { value: "exhausted", label: "已耗尽" },
                ]} className="w-28" />
          <label className="flex cursor-pointer items-center gap-1.5 rounded-md border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-50 dark:border-zinc-600 dark:hover:bg-zinc-800">
            <input type="checkbox" checked={filterExpiring} onChange={e => setFilterExpiring(e.target.checked)} className="h-4 w-4 rounded" />
            <span className="text-zinc-600 dark:text-zinc-400">即将过期</span>
          </label>
          {isAdmin && scope === "all" && (
            <Select value={filterUser || "_all"} onValueChange={v => setFilterUser(v === "_all" ? "" : v)}
              placeholder="创建者" options={[
                { value: "_all", label: "全部用户" }, ...allUsers.map(u => ({ value: u.id, label: u.name })),
              ]} className="w-28" />
          )}
          <button onClick={() => setShowDateRange(!showDateRange)}
            className="flex items-center gap-1 rounded-md border border-zinc-300 px-3 py-1.5 text-sm text-zinc-600 hover:bg-zinc-50 dark:border-zinc-600 dark:text-zinc-400 dark:hover:bg-zinc-800">
            <Filter size={14} />时间
          </button>
          {hasFilters && <button onClick={clearFilters} className="flex items-center gap-1 text-sm text-red-500 hover:text-red-600"><X size={14} />清除</button>}
        </div>

        {/* 移动端筛选面板 */}
        {showMobileFilters && (
          <div className="mt-2 flex flex-col gap-2 sm:hidden">
            <div className="flex flex-wrap items-center gap-2">
              <Select value={filterStatus || "_all"} onValueChange={v => setFilterStatus(v === "_all" ? "" : v)}
                placeholder="状态" options={[
                  { value: "_all", label: "全部状态" }, { value: "active", label: "活跃" },
                  { value: "disabled", label: "已禁用" }, { value: "expired", label: "已过期" },
                  { value: "exhausted", label: "已耗尽" },
                ]} className="flex-1 min-w-0" />
              <label className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-zinc-300 px-2.5 py-1.5 text-xs dark:border-zinc-600">
                <input type="checkbox" checked={filterExpiring} onChange={e => setFilterExpiring(e.target.checked)} className="h-4 w-4 rounded" />
                <span>即将过期</span>
              </label>
            </div>
            {isAdmin && scope === "all" && (
              <Select value={filterUser || "_all"} onValueChange={v => setFilterUser(v === "_all" ? "" : v)}
                placeholder="创建者" options={[
                  { value: "_all", label: "全部用户" }, ...allUsers.map(u => ({ value: u.id, label: u.name })),
                ]} />
            )}
            <button onClick={() => setShowDateRange(!showDateRange)}
              className="flex items-center gap-1 rounded-md border border-zinc-300 px-3 py-1.5 text-sm text-zinc-600 dark:border-zinc-600 dark:text-zinc-400">
              <Filter size={14} />{showDateRange ? "隐藏" : "显示"}时间范围
            </button>
            {hasFilters && <button onClick={clearFilters} className="flex items-center gap-1 text-sm text-red-500"><X size={14} />清除所有筛选</button>}
          </div>
        )}

        {showDateRange && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Input id="filter-from" type="datetime-local" value={filterFrom} onChange={e => setFilterFrom(e.target.value)}
              className="w-full sm:w-44" />
            <span className="hidden text-xs text-zinc-400 sm:inline">至</span>
            <Input id="filter-to" type="datetime-local" value={filterTo} onChange={e => setFilterTo(e.target.value)}
              className="w-full sm:w-44" />
          </div>
        )}
      </div>

      {/* 结果统计 */}
      {!loading && totalItems > 0 && <p className="text-xs sm:text-sm text-zinc-500">共 <strong className="text-zinc-700 dark:text-zinc-300">{totalItems}</strong> 条结果，第 {page}/{totalPages} 页</p>}

      {/* 列表 */}
      {loading ? (
        <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <CardSkeleton key={i} />)}</div>
      ) : urls.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-4 py-12 sm:py-16">
            <Link size={40} className="text-zinc-300 dark:text-zinc-600" />
            <p className="text-sm text-zinc-500 dark:text-zinc-400">{searchQuery || hasFilters ? "没有匹配的链接" : "还没有短链接，点击右上角创建"}</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {urls.map(url => {
            const expired = isExpired(url.expiresAt);
            const expiringSoon = url.expiresAt && !expired && new Date(url.expiresAt).getTime() - now < 86400000;
            const exhausted = isExhausted(url);
            return (
              <Card key={url.id}
                className={`transition-all duration-200 active:scale-[0.99] hover:-translate-y-0.5 hover:shadow-md ${
                  !url.isActive || expired || exhausted ? "opacity-50" : ""
                } ${expiringSoon && scope === "all" ? "ring-1 ring-amber-400" : ""}`}>
                <CardContent className="px-3 py-3 sm:px-5 sm:py-4">
                  {/* 行1: 短链接 + 操作 */}
                  <div className="flex items-center gap-1.5">
                    <Globe size={14} className="shrink-0 text-zinc-400" />
                    <a href={`${fullUrl(url)}/${url.shortCode}`} target="_blank"
                      className="truncate text-sm font-medium text-blue-600 hover:underline dark:text-blue-400">
                      {fullUrl(url)}/{url.shortCode}
                    </a>
                    <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0"
                      onClick={() => {
                        if (copyTemplate) {
                          try {
                            const fn = new Function("obj", copyTemplate);
                            const data = {
                              url: `${fullUrl(url)}/${url.shortCode}`,
                              shortCode: url.shortCode,
                              originalUrl: url.originalUrl,
                              name: url.name || "",
                              note: url.note || "",
                              password: url.plainPassword || "",
                            };
                            const result = fn(data);
                            const text = typeof result === "string" ? result : Object.values(result).join("\n");
                            navigator.clipboard.writeText(text);
                            toast("已复制", "success");
                          } catch { navigator.clipboard.writeText(`${fullUrl(url)}/${url.shortCode}`); toast("已复制", "success"); }
                        } else {
                          navigator.clipboard.writeText(`${fullUrl(url)}/${url.shortCode}`);
                          toast("已复制", "success");
                        }
                      }}>
                      <Copy size={13} />
                    </Button>
                    {scope === "all" && url.user && (
                      <span className="hidden shrink-0 items-center gap-1 rounded bg-zinc-100 px-1.5 py-0.5 text-xs text-zinc-600 sm:inline-flex dark:bg-zinc-800 dark:text-zinc-400">
                        <User size={10} />{url.user.name}
                      </span>
                    )}
                    {expiringSoon && (
                      <span className="hidden shrink-0 items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-700 sm:inline-flex dark:bg-amber-900 dark:text-amber-200">
                        <AlertTriangle size={10} />即将过期
                      </span>
                    )}
                    <div className="ml-auto flex shrink-0 items-center gap-0">
                      <Button variant="ghost" size="icon" className="h-9 w-9 sm:h-8 sm:w-8"
                        onClick={() => setDetailCode(url.shortCode)} title="访问详情">
                        <Eye size={15} />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-9 w-9 sm:h-8 sm:w-8"
                        onClick={() => handleToggleActive(url.shortCode, url.isActive)} title={url.isActive ? "禁用" : "启用"}>
                        <Power size={15} />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-9 w-9 sm:h-8 sm:w-8"
                        onClick={() => window.open(`${fullUrl(url)}/${url.shortCode}`, "_blank")} title="打开">
                        <ExternalLink size={15} />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-9 w-9 sm:h-8 sm:w-8"
                        onClick={() => setDeleteTarget(url.shortCode)} title="删除">
                        <Trash2 size={15} className="text-red-500" />
                      </Button>
                    </div>
                  </div>

                  {/* 行2: 名称（可编辑） */}
                  <div className="mt-1.5">{renderEditField(url, "name", "名称", FileText, "添加名称...")}</div>

                  {/* 行3: 目标 URL（可编辑） */}
                  <div className="mt-0.5">{renderEditField(url, "originalUrl", "URL", Globe, "点击编辑目标 URL")}</div>

                  {/* 行4: 备注（可编辑） */}
                  <div className="mt-0.5">{renderEditField(url, "note", "备注", FileText, "添加备注...")}</div>

                  {/* 行5: 元数据 */}
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-400">
                    {canFullEdit ? (
                      <div className="inline-flex items-center gap-1">
                        {editState?.code === url.shortCode && editState.field === "remainingVisits" ? (
                          <div className="flex items-center gap-1">
                            <input type="number" value={editState.value} onChange={e => { editValueRef.current = e.target.value; setEditState({ ...editState!, value: e.target.value }); }}
                              className="h-6 w-16 rounded border border-zinc-300 bg-white px-1 text-xs focus:outline-none focus:ring-2 focus:ring-zinc-400 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100"
                              autoFocus onKeyDown={e => { if (e.key === "Enter") { editValueRef.current = e.currentTarget.value; handleSaveEdit(e.currentTarget.value); } if (e.key === "Escape") setEditState(null); }}
                              min={0} />
                            <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" onClick={() => handleSaveEdit()} disabled={savingEdit}><Check size={12} /></Button>
                            <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" onClick={() => setEditState(null)}><X size={12} /></Button>
                          </div>
                        ) : (
                          <span className="group inline-flex cursor-pointer items-center gap-1 text-xs text-zinc-400 underline-offset-2 hover:underline dark:text-zinc-500"
                            onClick={() => startEdit(url.shortCode, "remainingVisits", url.remainingVisits !== null && url.remainingVisits !== undefined ? String(url.remainingVisits) : "")}>
                            <Eye size={11} className="shrink-0" />
                            {url.remainingVisits != null ? `剩余 ${url.remainingVisits} 次` : "无限制"}
                            <Edit3 size={11} className="shrink-0 text-zinc-300 opacity-0 transition-opacity group-hover:opacity-100" />
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1"><Eye size={11} />{url.remainingVisits != null ? `剩余 ${url.remainingVisits} 次` : "无限制"}</span>
                    )}
                    {canFullEdit ? (
                      <div className="inline-flex items-center gap-1">
                        <Clock size={11} />
                        {editState?.code === url.shortCode && editState.field === "expiresAt" ? (
                          editState.value === "custom" ? (
                            <input type="datetime-local" value={customDate} onChange={e => setCustomDate(e.target.value)}
                              className="h-6 rounded border border-zinc-300 bg-white px-1 text-xs focus:outline-none focus:ring-2 focus:ring-zinc-400 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100"
                              autoFocus onBlur={() => { if (customDate) { handleSaveEdit(new Date(customDate).toISOString()); } else setEditState(null); }} />
                          ) : (
                            <select value={editState.value || "permanent"} onChange={e => { const v = e.target.value; if (v === "custom") { setCustomDate(""); setEditState({ ...editState!, value: "custom" }); } else setEditState({ ...editState!, value: v }); }}
                              className="h-6 rounded border border-zinc-300 bg-white px-1 text-xs focus:outline-none focus:ring-2 focus:ring-zinc-400 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100"
                              autoFocus onBlur={() => { if (editState?.value !== "custom") handleSaveEdit(); }}>
                              <option value="1h">1 小时后</option>
                              <option value="12h">12 小时后</option>
                              <option value="24h">24 小时后</option>
                              <option value="7d">7 天后</option>
                              <option value="30d">30 天后</option>
                              <option value="90d">90 天后</option>
                              <option value="1y">1 年后</option>
                              <option value="permanent">永久</option>
                              <option value="custom">自定义</option>
                            </select>
                          )
                        ) : (
                          <span className="cursor-pointer text-xs underline-offset-2 hover:underline dark:text-zinc-400"
                            onClick={() => startEdit(url.shortCode, "expiresAt", url.expiresAt ? url.expiresAt : "permanent")}>
                            {formatDate(url.expiresAt)}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1"><Clock size={11} />{formatDate(url.expiresAt)}</span>
                    )}
                    {url.passwordType !== "NONE" && <span className="inline-flex items-center gap-1"><Key size={11} />加密</span>}
                    {!url.isActive && <span className="text-amber-500">已禁用</span>}
                    {expired && <span className="text-red-500">已过期</span>}
                    {exhausted && <span className="text-red-500">已耗尽</span>}
                    {(() => { try { return new URL(url.originalUrl).hostname; } catch { return ""; } })() && (
                      <span className="hidden sm:inline">{(() => { try { return new URL(url.originalUrl).hostname; } catch { return ""; } })()}</span>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* 创建弹窗 */}
      <Dialog open={showCreate} onOpenChange={o => { if (!o) setShowCreate(false); }} title="创建短链接">
        <CreateUrlForm onSuccess={url => {
          setUrls(p => [{ ...url, visitCount: 0, remainingVisits: null, isActive: true, createdAt: url.createdAt || new Date().toISOString() } as ShortUrl, ...p]);
          setShowCreate(false);
        }} onCancel={() => setShowCreate(false)} defaultDomain={defaultDomain} defaultDomainHttps={defaultDomainHttps} />
      </Dialog>

      {/* 分页 */}
      {totalItems > 0 && (
      <div className="flex items-center justify-center gap-2 flex-nowrap">
        {totalItems > 0 && <><Button variant="outline" size="sm" disabled={page <= 1} onClick={() => fetchUrls(page - 1)}>上一页</Button>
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
              onClick={() => fetchUrls(p)} className="min-w-[32px]">{p}</Button>
          )
        )}
        <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => fetchUrls(page + 1)}>下一页</Button></>}
        <Select value={pageSize} onValueChange={v => { setPageSize(v); fetchUrls(1, v); }}
          options={[
            { value: "5", label: "5条/页" }, { value: "10", label: "10条/页" },
            { value: "20", label: "20条/页" }, { value: "50", label: "50条/页" },
            { value: "100", label: "100条/页" }, { value: "200", label: "200条/页" },
            { value: "300", label: "300条/页" }, { value: "500", label: "500条/页" },
          ]} className="w-32 shrink-0 whitespace-nowrap" />
      </div>
      )}

      {/* 删除确认 */}
      <Dialog open={!!deleteTarget} onOpenChange={o => !o && setDeleteTarget(null)} title="确认删除" description="删除后无法恢复，确定要删除此短链接吗？">
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDeleteTarget(null)}>取消</Button>
          <Button variant="destructive" onClick={() => deleteTarget && handleDelete(deleteTarget)}>删除</Button>
        </div>
      </Dialog>

      {/* 访问详情弹窗 */}
      {detailCode && <VisitDetail shortCode={detailCode} onClose={() => setDetailCode(null)} />}
    </div>
  );
}
