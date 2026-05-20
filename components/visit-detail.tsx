"use client";

import { useState } from "react";
import { Globe, Monitor, Key, Copy, Check, RefreshCw, BarChart3 } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Chart } from "@/components/ui/chart";
import { useToast } from "@/components/ui/toast";
import type { EChartsOption } from "echarts";

interface Visit {
  id: string;
  ipAddress: string | null;
  userAgent: string | null;
  visitedAt: string;
}

interface UrlDetail {
  id: string;
  shortCode: string;
  originalUrl: string;
  name: string | null;
  note: string | null;
  passwordType: string;
  plainPassword: string | null;
  visitCount: number;
  uv: number;
  dailyVisits: { date: string; pv: number }[];
  createdAt: string;
  visits: Visit[];
}

interface Props {
  shortCode: string;
  onClose: () => void;
}

export function VisitDetail({ shortCode, onClose }: Props) {
  const [data, setData] = useState<UrlDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [changingPwd, setChangingPwd] = useState(false);
  const [newPwdValue, setNewPwdValue] = useState("");
  const { toast } = useToast();

  useState(() => {
    fetch(`/api/urls/${shortCode}`)
      .then(r => r.json())
      .then(d => { if (d.ok) setData(d.data); })
      .finally(() => setLoading(false));
  });

  const handleChangePassword = async () => {
    if (!data) return;
    setChangingPwd(true);
    try {
      const isNumeric = data.passwordType === "RANDOM_NUMERIC";
      const body = isNumeric ? { regeneratePassword: true } : { newPassword: newPwdValue };
      const r = await fetch(`/api/urls/${shortCode}/password`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const d = await r.json();
      if (d.ok) { setData(prev => prev ? { ...prev, plainPassword: d.data.plainPassword } : null); toast("密码已更新", "success"); setNewPwdValue(""); }
      else toast(d.error || "更新失败", "error");
    } catch { toast("网络错误", "error"); }
    finally { setChangingPwd(false); }
  };

  // 迷你折线图
  const lineOption: EChartsOption = data ? {
    tooltip: { trigger: "axis" },
    xAxis: { type: "category", data: data.dailyVisits.map(d => d.date), axisLabel: { fontSize: 10 }, axisLine: { show: false }, axisTick: { show: false } },
    yAxis: { type: "value", minInterval: 1, show: false },
    grid: { left: 4, right: 4, top: 8, bottom: 4 },
    series: [{
      data: data.dailyVisits.map(d => d.pv),
      type: "line", smooth: true, showSymbol: false,
      lineStyle: { width: 1.5, color: "#18181b" },
      areaStyle: { color: "rgba(24,24,27,0.06)" },
    }],
  } : {};

  return (
    <Dialog open onOpenChange={o => !o && onClose()} title={`/${shortCode} 详情`}>
      {loading ? (
        <p className="py-4 text-sm text-zinc-400">加载中...</p>
      ) : data ? (
        <div className="space-y-4">
          {/* 基本信息 */}
          <div className="rounded-lg bg-zinc-50 p-3 text-sm dark:bg-zinc-800">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">目标 URL</p>
            <p className="mt-0.5 truncate text-zinc-900 dark:text-zinc-100">{data.originalUrl}</p>
          </div>
          {data.name && (
            <div className="rounded-lg bg-zinc-50 p-3 text-sm dark:bg-zinc-800">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">名称</p>
              <p className="mt-0.5 text-zinc-900 dark:text-zinc-100">{data.name}</p>
            </div>
          )}

          {/* PV / UV 统计 */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg border border-zinc-200 p-3 text-center dark:border-zinc-700">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">总访问 (PV)</p>
              <p className="mt-1 text-xl font-bold text-zinc-900 dark:text-zinc-100">{data.visitCount}</p>
            </div>
            <div className="rounded-lg border border-zinc-200 p-3 text-center dark:border-zinc-700">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">独立访客 (UV)</p>
              <p className="mt-1 text-xl font-bold text-zinc-900 dark:text-zinc-100">{data.uv}</p>
            </div>
          </div>

          {/* 近 7 天趋势迷你图 */}
          <div className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-700">
            <p className="mb-1 flex items-center gap-1 text-xs font-medium text-zinc-500">
              <BarChart3 size={12} />近 7 天访问趋势
            </p>
            <Chart option={lineOption} height={120} />
          </div>

          {/* 密码信息 */}
          {data.passwordType !== "NONE" && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-950">
              <p className="flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-300">
                <Key size={12} />{data.passwordType === "RANDOM_NUMERIC" ? "6位数字密码" : "文本密码"}
              </p>
              {data.plainPassword ? (
                <div className="mt-1 flex items-center gap-2">
                  <code className="rounded bg-amber-100 px-2 py-1 font-mono text-sm text-amber-900 dark:bg-amber-900 dark:text-amber-100">{data.plainPassword}</code>
                  <Button variant="ghost" size="icon" className="h-7 w-7"
                    onClick={() => { navigator.clipboard.writeText(data.plainPassword || ""); setCopied(true); setTimeout(() => setCopied(false), 2000); toast("已复制", "success"); }}>
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                  </Button>
                </div>
              ) : <p className="mt-1 text-xs text-amber-600">密码已不可见</p>}
            </div>
          )}

          {/* 修改密码 */}
          {data.passwordType !== "NONE" && (
            <div className="space-y-2 rounded-lg border border-zinc-200 p-3 dark:border-zinc-700">
              <p className="text-xs font-medium text-zinc-500">修改密码</p>
              {data.passwordType === "RANDOM_NUMERIC" ? (
                <Button variant="outline" size="sm" onClick={handleChangePassword} disabled={changingPwd}>
                  <RefreshCw size={14} />{changingPwd ? "生成中..." : "重新生成 6 位数字密码"}
                </Button>
              ) : (
                <div className="flex items-center gap-2">
                  <Input value={newPwdValue} onChange={e => setNewPwdValue(e.target.value)} placeholder="输入新密码" className="flex-1" type="text" />
                  <Button size="sm" onClick={handleChangePassword} disabled={changingPwd || !newPwdValue}>{changingPwd ? "修改中..." : "修改"}</Button>
                </div>
              )}
            </div>
          )}

          {/* 访问记录 */}
          {data.visits.length > 0 ? (
            <div className="space-y-2 max-h-48 overflow-y-auto">
              <p className="text-xs font-medium text-zinc-500">最近访问记录</p>
              {data.visits.map(v => (
                <div key={v.id} className="rounded-md border border-zinc-100 bg-white p-2 text-xs dark:border-zinc-700 dark:bg-zinc-900">
                  <div className="flex items-center justify-between text-zinc-500">
                    <span className="inline-flex items-center gap-1"><Globe size={11} />{(() => { const loc = (v as unknown as { location: string }).location; return loc === "内网" ? v.ipAddress || "内网" : loc || v.ipAddress || "未知"; })()}</span>
                    <span>{new Date(v.visitedAt).toLocaleString("zh-CN")}</span>
                  </div>
                  {v.userAgent && <p className="mt-0.5 truncate text-zinc-400" title={v.userAgent}><Monitor size={11} className="inline mr-1" />{v.userAgent}</p>}
                </div>
              ))}
            </div>
          ) : <p className="py-2 text-sm text-zinc-400">暂无访问记录</p>}
        </div>
      ) : <p className="py-4 text-sm text-red-500">获取详情失败</p>}
    </Dialog>
  );
}
