// Plan durations. Kept free of any validation-library import so the onboarding wizard (a client component) can use them
// without shipping the schema library to the browser. src/lib/plan/schema.ts re-exports these for server code.
export const DURATIONS = ["TWO_WEEKS", "ONE_MONTH", "THREE_MONTHS", "SIX_MONTHS", "ONE_YEAR", "CUSTOM"] as const;
export type DurationKind = (typeof DURATIONS)[number];

/** Fixed durations in days; CUSTOM carries its own. */
export const DURATION_DAYS: Record<Exclude<DurationKind, "CUSTOM">, number> = {
  TWO_WEEKS: 14,
  ONE_MONTH: 30,
  THREE_MONTHS: 90,
  SIX_MONTHS: 180,
  ONE_YEAR: 365,
};
