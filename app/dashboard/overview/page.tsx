"use client";

import { useEffect, useState } from "react";
import { Link, Activity, Eye, Lock, PieChart, TrendingUp, Users } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Chart } from "@/components/ui/chart";
import type { EChartsOption } from "echarts";

interface Stats {
  totalLinks: number;
  activeLinks: number;
  totalVisits: number;
  encryptedLinks: number;
  distribution: { permanent: number; active: number; expired: number; disabled: number };
  dailyVisits: { date: string; count: number }[];
  byUser: { name: string; count: number }[];
}

function MiniStat({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: number; color: string }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-zinc-200 bg-white p-4 transition-shadow hover:shadow-md dark:border-zinc-700 dark:bg-zinc-900">
      <div className={`flex h-10 w-10 items-center justify-center rounded-full ${color}`}>{icon}</div>
      <div>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">{label}</p>
        <p className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">{value.toLocaleString()}</p>
      </div>
    </div>
  );
}

export default function OverviewPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const isDark = document.documentElement.classList.contains("dark");
    setIsDark(isDark); // eslint-disable-line react-hooks/set-state-in-effect
    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains("dark"));
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, [setIsDark]);

  useEffect(() => {
    fetch("/api/stats").then(r => r.json()).then(d => {
      if (d.ok) setStats(d.data);
      setLoading(false);
    });
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center py-24"><p className="text-zinc-400">加载中...</p></div>;
  }
  if (!stats) {
    return <div className="flex items-center justify-center py-24"><p className="text-red-500">获取数据失败</p></div>;
  }

  const textColor = isDark ? "#a1a1aa" : "#71717a";
  const axisColor = isDark ? "#3f3f46" : "#e4e4e7";

  // 访问趋势折线图
  const lineOption: EChartsOption = {
    tooltip: { trigger: "axis" },
    xAxis: { type: "category", data: stats.dailyVisits.map(d => d.date.slice(5)), axisLine: { lineStyle: { color: axisColor } }, axisLabel: { color: textColor } },
    yAxis: { type: "value", minInterval: 1, axisLine: { show: false }, splitLine: { lineStyle: { color: axisColor } }, axisLabel: { color: textColor } },
    grid: { left: 40, right: 16, top: 20, bottom: 24 },
    series: [{
      data: stats.dailyVisits.map(d => d.count),
      type: "line",
      smooth: true,
      lineStyle: { width: 2, color: "#18181b" },
      areaStyle: { color: isDark ? "rgba(255,255,255,0.08)" : "rgba(24,24,27,0.08)" },
      symbol: "circle",
      symbolSize: 6,
      itemStyle: { color: "#18181b" },
    }],
  };

  // 过期状态分布饼图
  const distData = [
    { name: "永久", value: stats.distribution.permanent },
    { name: "活跃（有有效期）", value: stats.distribution.active },
    { name: "已过期", value: stats.distribution.expired },
    { name: "已禁用", value: stats.distribution.disabled },
  ].filter(d => d.value > 0);

  const pieOption: EChartsOption = {
    tooltip: { trigger: "item", formatter: "{b}: {c} ({d}%)" },
    series: [{
      type: "pie",
      radius: ["36%", "65%"],
      center: ["50%", "50%"],
      avoidLabelOverlap: true,
      itemStyle: { borderRadius: 6, borderColor: isDark ? "#18181b" : "#fff", borderWidth: 2 },
      label: { color: textColor, fontSize: 12 },
      data: distData.length > 0 ? distData : [{ name: "暂无数据", value: 1 }],
      color: ["#18181b", "#a1a1aa", "#ef4444", "#f59e0b"],
    }],
  };

  // 各用户链接数柱状图
  const userOption: EChartsOption = stats.byUser.length > 0 ? {
    tooltip: { trigger: "axis" },
    xAxis: { type: "category", data: stats.byUser.map(u => u.name), axisLabel: { color: textColor, rotate: 20 }, axisLine: { lineStyle: { color: axisColor } } },
    yAxis: { type: "value", minInterval: 1, axisLine: { show: false }, splitLine: { lineStyle: { color: axisColor } }, axisLabel: { color: textColor } },
    grid: { left: 40, right: 16, top: 20, bottom: 48 },
    series: [{
      type: "bar", data: stats.byUser.map(u => u.count),
      itemStyle: { color: "#18181b", borderRadius: [4, 4, 0, 0] },
      barMaxWidth: 40,
    }],
  } : {};

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">概览</h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">短链接服务整体数据统计</p>
      </div>

      {/* 统计卡片 */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <MiniStat icon={<Link size={18} />} label="总链接" value={stats.totalLinks} color="bg-blue-100 text-blue-600 dark:bg-blue-900 dark:text-blue-300" />
        <MiniStat icon={<Activity size={18} />} label="活跃" value={stats.activeLinks} color="bg-green-100 text-green-600 dark:bg-green-900 dark:text-green-300" />
        <MiniStat icon={<Eye size={18} />} label="总访问" value={stats.totalVisits} color="bg-purple-100 text-purple-600 dark:bg-purple-900 dark:text-purple-300" />
        <MiniStat icon={<Lock size={18} />} label="加密" value={stats.encryptedLinks} color="bg-amber-100 text-amber-600 dark:bg-amber-900 dark:text-amber-300" />
      </div>

      {/* 图表区域 */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 访问趋势 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <TrendingUp size={18} />
              近 7 天访问趋势
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Chart option={lineOption} height={280} />
          </CardContent>
        </Card>

        {/* 状态分布 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <PieChart size={18} />
              链接状态分布
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Chart option={pieOption} height={280} />
          </CardContent>
        </Card>
      </div>

      {/* 各用户链接数（管理员可见） */}
      {stats.byUser.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Users size={18} />
              各用户链接数
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Chart option={userOption} height={280} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
