"use client";

import dynamic from "next/dynamic";
import type { EChartsOption } from "echarts";

const ReactECharts = dynamic(() => import("echarts-for-react"), { ssr: false });

interface ChartProps {
  option: EChartsOption;
  height?: number;
  className?: string;
}

export function Chart({ option, height = 300, className = "" }: ChartProps) {
  return (
    <div className={className}>
      <ReactECharts option={option} style={{ height }} notMerge />
    </div>
  );
}
