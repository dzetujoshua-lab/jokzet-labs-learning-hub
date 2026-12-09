"use client";

import dynamic from "next/dynamic";
import { ChartSkeleton } from "@/components/ui/chart-skeleton";

export const HoursChart = dynamic(() => import("./analytics-charts").then((m) => m.HoursChart), { ssr: false, loading: () => <ChartSkeleton className="h-56" /> });
export const DepartmentChart = dynamic(() => import("./analytics-charts").then((m) => m.DepartmentChart), { ssr: false, loading: () => <ChartSkeleton className="h-80" /> });
export const ScoreChart = dynamic(() => import("./analytics-charts").then((m) => m.ScoreChart), { ssr: false, loading: () => <ChartSkeleton className="h-56" /> });
