/** Placeholder with the same height as the chart it stands in for, so the page does not shift when the chart arrives. */
export function ChartSkeleton({ className }: { className: string }) {
  return <div role="status" aria-label="Loading chart" className={`${className} w-full animate-pulse rounded-2xl bg-secondary/40`} />;
}
