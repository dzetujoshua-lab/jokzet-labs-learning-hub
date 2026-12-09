"use client";

import dynamic from "next/dynamic";
import { ChartSkeleton } from "@/components/ui/chart-skeleton";

export const MonthlyChart = dynamic(() => import("./overview-charts").then((m) => m.MonthlyChart), { ssr: false, loading: () => <ChartSkeleton className="h-64" /> });
export const BarList = dynamic(() => import("./overview-charts").then((m) => m.BarList), { ssr: false, loading: () => <ChartSkeleton className="h-40" /> });
