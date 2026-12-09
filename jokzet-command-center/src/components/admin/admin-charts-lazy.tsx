"use client";

import dynamic from "next/dynamic";
import { ChartSkeleton } from "@/components/ui/chart-skeleton";

// The charting library is large. These load it after the page's text and numbers are already on screen.
export const Donut = dynamic(() => import("./admin-charts").then((m) => m.Donut), { ssr: false, loading: () => <ChartSkeleton className="h-[150px]" /> });
export const BarsByProgramme = dynamic(() => import("./admin-charts").then((m) => m.BarsByProgramme), { ssr: false, loading: () => <ChartSkeleton className="h-[210px]" /> });
export const ActivityArea = dynamic(() => import("./admin-charts").then((m) => m.ActivityArea), { ssr: false, loading: () => <ChartSkeleton className="h-[190px]" /> });
