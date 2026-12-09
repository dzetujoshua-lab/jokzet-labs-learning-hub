import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { actorWith } from "@/lib/auth/access";
import { writeAudit } from "@/lib/audit";
import { db } from "@/lib/db";

/**
 * The learner directory for Academy Admins (support and operations). It lists who has an account and where they are in the
 * Academy: name, email, when they joined, onboarding state, courses, last recorded activity and counts. It deliberately holds no
 * evidence, submissions' content, scores, feedback or notes: those stay with the reviewers who are scoped to them.
 * The acting account is re-read and must hold "learners.view" (or "learners.suspend" to suspend) right now.
 */
export type Result<T> = ({ ok: true } & T) | { ok: false; error: string };
export const PAGE_SIZE = 25;
export const ACTIVE_DAYS = 14;
const DAY = 24 * 60 * 60 * 1000;

export const queryShape = z.object({
  q: z.string().trim().max(80).optional(),
  filter: z.enum(["all", "active", "inactive", "onboarding", "suspended"]).optional(),
  course: z.string().trim().toLowerCase().max(40).optional(),
  page: z.coerce.number().int().min(1).max(10_000).optional(),
});
export type LearnerQuery = z.infer<typeof queryShape>;

export type LearnerRow = {
  email: string; suspended: boolean; displayName: string; joined: Date; onboarding: string; mode: string; courses: string[]; lastActivity: Date | null; passed: number; submitted: number; active: boolean;
};
export type LearnerPage = { rows: LearnerRow[]; total: number; page: number; pages: number; departments: { code: string; name: string }[]; query: { q: string; filter: string; course: string } };

const clean = (s: string | undefined) => (s ?? "").replace(/[%_\\]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);

export async function listLearners(actorId: string, input: unknown, now: Date = new Date()): Promise<Result<{ data: LearnerPage }>> {
  if (!(await actorWith(actorId, "learners.view"))) return { ok: false, error: "You do not have access to the learner directory." };
  const parsed = queryShape.safeParse(input ?? {});
  const p = parsed.success ? parsed.data : {};
  const q = clean(p.q);
  const filter = p.filter ?? "all";
  const course = p.course ?? "";
  const since = new Date(now.getTime() - ACTIVE_DAYS * DAY);

  // Each condition stands alone and they are all required, so a search and a filter never replace one another.
  const conditions: Prisma.UserWhereInput[] = [{ role: "LEARNER" }];
  if (q.length >= 2) conditions.push({ OR: [{ email: { contains: q, mode: "insensitive" } }, { profile: { displayName: { contains: q, mode: "insensitive" } } }] });
  if (filter === "active") conditions.push({ activity: { some: { occurredAt: { gte: since } } } });
  if (filter === "inactive") conditions.push({ activity: { none: { occurredAt: { gte: since } } } });
  if (filter === "onboarding") conditions.push({ OR: [{ profile: null }, { profile: { onboardingStatus: { not: "COMPLETE" } } }] });
  if (filter === "suspended") conditions.push({ isActive: false });
  if (course) conditions.push({ courseEnrolments: { some: { department: { code: course }, status: { in: ["ACTIVE", "PAUSED"] } } } });
  const finalWhere: Prisma.UserWhereInput = { AND: conditions };

  const total = await db.user.count({ where: finalWhere });
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(p.page ?? 1, pages);
  const users = await db.user.findMany({
    where: finalWhere, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE,
    select: {
      id: true, email: true, createdAt: true, isActive: true,
      profile: { select: { displayName: true, onboardingStatus: true, learnerMode: true } },
      courseEnrolments: { where: { status: { in: ["ACTIVE", "PAUSED"] } }, select: { department: { select: { name: true } } } },
      _count: { select: { learnerMissions: { where: { status: "PASSED" } }, submissions: { where: { status: { in: ["SUBMITTED", "ASSESSED"] } } } } },
    },
  });
  const last = await db.activityRecord.groupBy({ by: ["userId"], where: { userId: { in: users.map((u) => u.id) } }, _max: { occurredAt: true } });
  const departments = await db.department.findMany({ select: { code: true, name: true }, orderBy: { sortOrder: "asc" } });

  return {
    ok: true,
    data: {
      total, page, pages, departments, query: { q, filter, course },
      rows: users.map((u) => {
        const lastActivity = last.find((l) => l.userId === u.id)?._max.occurredAt ?? null;
        return {
          email: u.email, suspended: !u.isActive, displayName: u.profile?.displayName ?? "(no profile yet)", joined: u.createdAt, onboarding: u.profile?.onboardingStatus ?? "NOT_STARTED", mode: u.profile?.learnerMode ?? "PERSONALISED",
          courses: u.courseEnrolments.map((e) => e.department.name), lastActivity, passed: u._count.learnerMissions, submitted: u._count.submissions, active: !!lastActivity && lastActivity >= since,
        };
      }),
    },
  };
}

const reasonShape = z.object({ email: z.string().trim().toLowerCase().email().max(254), active: z.boolean(), reason: z.string().trim().min(5, "Give a reason of at least a few words.").max(300) });

/**
 * Suspends or restores a LEARNER account (the only accounts this can touch). A suspended learner cannot sign in and every open
 * session is ended at once; their work, progress and history are kept untouched. A reason is required and the change is recorded in
 * the audit log with who made it. Staff accounts, and your own, cannot be suspended here.
 */
export async function setLearnerActive(actorId: string, input: unknown): Promise<Result<{ email: string; active: boolean }>> {
  const parsed = reasonShape.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the details." };
  const actor = await actorWith(actorId, "learners.suspend");
  if (!actor) return { ok: false, error: "You do not have permission to suspend accounts." };
  const { email, active, reason } = parsed.data;
  return db.$transaction(async (tx): Promise<Result<{ email: string; active: boolean }>> => {
    const target = await tx.user.findUnique({ where: { email }, select: { id: true, email: true, role: true, isActive: true } });
    if (!target || target.role !== "LEARNER") return { ok: false, error: "Only learner accounts can be suspended or restored here." };
    if (target.id === actor.id) return { ok: false, error: "You can't suspend your own account." };
    if (target.isActive === active) return { ok: false, error: active ? "That account is not suspended." : "That account is already suspended." };
    await tx.user.update({ where: { id: target.id }, data: { isActive: active } });
    if (!active) await tx.session.deleteMany({ where: { userId: target.id } }); // signed out everywhere, immediately
    await writeAudit({ actor, action: active ? "ACCOUNT_RESTORED" : "ACCOUNT_SUSPENDED", targetType: "USER", targetId: target.id, targetLabel: target.email, reason, before: { active: target.isActive }, after: { active } }, tx);
    return { ok: true, email: target.email, active };
  });
}
