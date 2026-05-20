"use client";

import { useEffect, useState } from "react";
import { Link, Activity, Eye, PieChart, TrendingUp, Users, Monitor, Smartphone, Clock, BarChart3, Globe } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Chart } from "@/components/ui/chart";
import type { EChartsOption } from "echarts";

interface DailyVisit { date: string; pv: number; uv: number }
interface DistItem { name: string; value: number }

interface StatsData {
  totalLinks: number; activeLinks: number; totalVisits: number; totalUv: number; encryptedLinks: number;
  distribution: { permanent: number; active: number; expired: number; disabled: number };
  dailyVisits: DailyVisit[];
  topUrls: { shortCode: string; name: string | null; url: string; visits: number }[];
  browserDist: DistItem[];
  osDist: DistItem[];
  hourlyDist: number[];
  createdTrend: { date: string; count: number }[];
  geoDist: DistItem[];
}

function MiniStat({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: string | number; color: string }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-zinc-200 bg-white p-4 transition-shadow hover:shadow-md dark:border-zinc-700 dark:bg-zinc-900">
      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${color}`}>{icon}</div>
      <div className="min-w-0">
        <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">{label}</p>
        <p className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">{typeof value === "number" ? value.toLocaleString() : value}</p>
      </div>
    </div>
  );
}

export default function OverviewPage() {
  const [data, setData] = useState<{ isAdmin: boolean; my: StatsData; total: StatsData | null } | null>(null);
  const [loading, setLoading] = useState(true);
  const [isDark, setIsDark] = useState(false);
  const [tab, setTab] = useState<"my" | "total">("my");

  useEffect(() => {
    const dark = document.documentElement.classList.contains("dark");
    setIsDark(dark); // eslint-disable-line react-hooks/set-state-in-effect
    const observer = new MutationObserver(() => setIsDark(document.documentElement.classList.contains("dark")));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    fetch("/api/stats").then(r => r.json()).then(d => { if (d.ok) setData(d.data); setLoading(false); });
  }, []);

  if (loading) return <div className="flex items-center justify-center py-20"><p className="text-zinc-400">加载中...</p></div>;
  if (!data) return <div className="flex items-center justify-center py-20"><p className="text-red-500">获取数据失败</p></div>;

  const stats = tab === "total" && data.total ? data.total : data.my;
  const isAdmin = data.isAdmin;
  const tc = isDark ? "#a1a1aa" : "#71717a";
  const ac = isDark ? "#3f3f46" : "#e4e4e7";

  // PV/UV 趋势
  const lineOpt: EChartsOption = {
    tooltip: { trigger: "axis" },
    legend: { data: ["PV", "UV"], bottom: 0, textStyle: { color: tc, fontSize: 12 } },
    xAxis: { type: "category", data: stats.dailyVisits.map(d => d.date), axisLine: { lineStyle: { color: ac } }, axisLabel: { color: tc } },
    yAxis: { type: "value", minInterval: 1, axisLine: { show: false }, splitLine: { lineStyle: { color: ac } }, axisLabel: { color: tc } },
    grid: { left: 40, right: 16, top: 24, bottom: 36 },
    series: [
      { name: "PV", data: stats.dailyVisits.map(d => d.pv), type: "line", smooth: true, lineStyle: { width: 2, color: "#18181b" }, areaStyle: { color: isDark ? "rgba(255,255,255,0.06)" : "rgba(24,24,27,0.06)" }, symbol: "circle", symbolSize: 5, itemStyle: { color: "#18181b" } },
      { name: "UV", data: stats.dailyVisits.map(d => d.uv), type: "line", smooth: true, lineStyle: { width: 2, color: "#a1a1aa" }, symbol: "diamond", symbolSize: 5, itemStyle: { color: "#a1a1aa" } },
    ],
  };

  // 状态分布
  const distData = [
    { name: "永久", value: stats.distribution.permanent },
    { name: "活跃（有有效期）", value: stats.distribution.active },
    { name: "已过期", value: stats.distribution.expired },
    { name: "已禁用", value: stats.distribution.disabled },
  ].filter(d => d.value > 0);
  const pieOpt: EChartsOption = {
    tooltip: { trigger: "item", formatter: "{b}: {c} ({d}%)" },
    series: [{ type: "pie", radius: ["36%", "65%"], center: ["50%", "50%"], itemStyle: { borderRadius: 6, borderColor: isDark ? "#18181b" : "#fff", borderWidth: 2 }, label: { color: tc, fontSize: 12 }, data: distData.length > 0 ? distData : [{ name: "暂无数据", value: 1 }], color: ["#18181b", "#a1a1aa", "#ef4444", "#f59e0b"] }],
  };

  // 热门链接
  const truncate = (s: string, n: number) => s.length > n ? s.slice(0, n) + "…" : s;
  const barOpt: EChartsOption = stats.topUrls.length > 0 ? {
    tooltip: { trigger: "axis", formatter: (p: unknown) => { const d = (p as { dataIndex: number }[])[0]; const u = stats.topUrls[d.dataIndex]; return `${truncate(u.name || u.shortCode, 40)}<br/>${u.visits} 次`; } },
    xAxis: { type: "value", minInterval: 1, axisLabel: { color: tc }, splitLine: { lineStyle: { color: ac } } },
    yAxis: { type: "category", data: stats.topUrls.map(u => truncate(u.name || u.shortCode, 16)), axisLabel: { color: tc, fontSize: 11 }, axisLine: { lineStyle: { color: ac } } },
    grid: { left: 80, right: 24, top: 12, bottom: 12 },
    series: [{ type: "bar", data: stats.topUrls.map(u => u.visits), itemStyle: { color: "#18181b", borderRadius: [0, 4, 4, 0] }, barMaxWidth: 24 }],
  } : {};

  // 浏览器分布
  const browserOpt: EChartsOption = {
    tooltip: { trigger: "item", formatter: "{b}: {c} ({d}%)" },
    series: [{ type: "pie", radius: ["36%", "65%"], center: ["50%", "50%"], itemStyle: { borderRadius: 6, borderColor: isDark ? "#18181b" : "#fff", borderWidth: 2 }, label: { color: tc, fontSize: 10, overflow: "break", width: 70 }, labelLayout: { hideOverlap: true }, data: stats.browserDist.length > 0 ? stats.browserDist : [{ name: "暂无", value: 1 }], color: ["#2563eb", "#ef4444", "#eab308", "#10b981", "#06b6d4", "#a855f7", "#f97316", "#ec4899", "#a1a1aa"] }],
  };

  // 操作系统分布
  const osOpt: EChartsOption = {
    tooltip: { trigger: "item", formatter: "{b}: {c} ({d}%)" },
    series: [{ type: "pie", radius: ["36%", "65%"], center: ["50%", "50%"], itemStyle: { borderRadius: 6, borderColor: isDark ? "#18181b" : "#fff", borderWidth: 2 }, label: { color: tc, fontSize: 10, overflow: "break", width: 70 }, labelLayout: { hideOverlap: true }, data: stats.osDist.length > 0 ? stats.osDist : [{ name: "暂无", value: 1 }], color: ["#2563eb", "#6b7280", "#f59e0b", "#22c55e", "#a855f7", "#06b6d4", "#f97316", "#a1a1aa"] }],
  };

  // 访问时段分布
  const hourLabels = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0") + ":00");
  const hourOpt: EChartsOption = {
    tooltip: { trigger: "axis", formatter: (p: unknown) => { const d = (p as { dataIndex: number }[])[0]; return `${hourLabels[d.dataIndex]}<br/>${stats.hourlyDist[d.dataIndex]} 次`; } },
    xAxis: { type: "category", data: hourLabels, axisLabel: { color: tc, fontSize: 10, interval: 3 }, axisLine: { lineStyle: { color: ac } } },
    yAxis: { type: "value", minInterval: 1, axisLabel: { color: tc }, splitLine: { lineStyle: { color: ac } }, axisLine: { show: false } },
    grid: { left: 40, right: 16, top: 16, bottom: 28 },
    series: [{ type: "bar", data: stats.hourlyDist, itemStyle: { color: "#18181b", borderRadius: [2, 2, 0, 0] }, barMaxWidth: 16 }],
  };

  // 地理分布
  const geoOpt: EChartsOption = stats.geoDist.length > 0 ? {
    tooltip: { trigger: "item", formatter: "{b}: {c} ({d}%)" },
    series: [{
      type: "pie", radius: ["36%", "65%"], center: ["50%", "50%"],
      itemStyle: { borderRadius: 6, borderColor: isDark ? "#18181b" : "#fff", borderWidth: 2 },
      label: { color: tc, fontSize: 10, overflow: "break", width: 70 },
      labelLayout: { hideOverlap: true },
      emphasis: { scale: false },
      data: stats.geoDist, color: ["#2563eb", "#ef4444", "#10b981", "#f59e0b", "#a855f7", "#06b6d4", "#ec4899", "#a1a1aa"],
    }],
  } : {};

  // 创建趋势
  const createOpt: EChartsOption = {
    tooltip: { trigger: "axis" },
    xAxis: { type: "category", data: stats.createdTrend.map(d => d.date), axisLabel: { color: tc }, axisLine: { lineStyle: { color: ac } } },
    yAxis: { type: "value", minInterval: 1, axisLabel: { color: tc }, splitLine: { lineStyle: { color: ac } }, axisLine: { show: false } },
    grid: { left: 40, right: 16, top: 16, bottom: 24 },
    series: [{ type: "bar", data: stats.createdTrend.map(d => d.count), itemStyle: { color: "#10b981", borderRadius: [2, 2, 0, 0] }, barMaxWidth: 32 }],
  };

  return (
    <div className="space-y-6">
      {/* 标题 */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">概览</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">{tab === "total" ? "全站数据统计" : "我的数据统计"}</p>
        </div>
        {isAdmin && data.total && (
          <div className="flex overflow-hidden rounded-lg border border-zinc-300 text-sm dark:border-zinc-600">
            <button onClick={() => setTab("total")} className={`px-4 py-1.5 ${tab === "total" ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900" : "bg-white text-zinc-600 hover:bg-zinc-100 dark:bg-zinc-900 dark:text-zinc-400"}`}>全站</button>
            <button onClick={() => setTab("my")} className={`px-4 py-1.5 ${tab === "my" ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900" : "bg-white text-zinc-600 hover:bg-zinc-100 dark:bg-zinc-900 dark:text-zinc-400"}`}>我的</button>
          </div>
        )}
      </div>

      {/* 统计卡片 */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <MiniStat icon={<Link size={18} />} label="总链接" value={stats.totalLinks} color="bg-blue-100 text-blue-600 dark:bg-blue-900 dark:text-blue-300" />
        <MiniStat icon={<Activity size={18} />} label="活跃" value={stats.activeLinks} color="bg-green-100 text-green-600 dark:bg-green-900 dark:text-green-300" />
        <MiniStat icon={<Eye size={18} />} label="总访问 (PV)" value={stats.totalVisits} color="bg-purple-100 text-purple-600 dark:bg-purple-900 dark:text-purple-300" />
        <MiniStat icon={<Users size={18} />} label="独立访客 (UV)" value={stats.totalUv} color="bg-rose-100 text-rose-600 dark:bg-rose-900 dark:text-rose-300" />
      </div>

      {/* 图表区域 */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 xl:grid-cols-3">
        {/* PV/UV 趋势 — 宽栏 */}
        <div className="lg:col-span-2 xl:col-span-3">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2 text-base"><TrendingUp size={18} />近 7 天访问趋势</CardTitle></CardHeader>
            <CardContent><Chart option={lineOpt} height={280} /></CardContent>
          </Card>
        </div>

        {/* 状态分布 */}
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><PieChart size={18} />链接状态</CardTitle></CardHeader>
          <CardContent><Chart option={pieOpt} height={260} /></CardContent>
        </Card>

        {/* 热门链接 */}
        {stats.topUrls.length > 0 && (
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Activity size={18} />热门链接</CardTitle></CardHeader>
            <CardContent><Chart option={barOpt} height={260} /></CardContent>
          </Card>
        )}

        {/* 创建趋势 */}
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><BarChart3 size={18} />创建趋势</CardTitle></CardHeader>
          <CardContent><Chart option={createOpt} height={260} /></CardContent>
        </Card>

        {/* 浏览器分布 */}
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Monitor size={18} />浏览器分布</CardTitle></CardHeader>
          <CardContent><Chart option={browserOpt} height={260} /></CardContent>
        </Card>

        {/* 操作系统分布 */}
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Smartphone size={18} />操作系统</CardTitle></CardHeader>
          <CardContent><Chart option={osOpt} height={260} /></CardContent>
        </Card>

        {/* 访问时段分布 */}
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Clock size={18} />访问时段</CardTitle></CardHeader>
          <CardContent><Chart option={hourOpt} height={260} /></CardContent>
        </Card>

        {/* 地理分布 */}
        {stats.geoDist.length > 0 && (
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Globe size={18} />访客地域</CardTitle></CardHeader>
            <CardContent><Chart option={geoOpt} height={260} /></CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
