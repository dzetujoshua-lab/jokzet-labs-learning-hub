import { z } from "zod";
import { actorWith, type Actor } from "@/lib/auth/access";
import { writeAudit } from "@/lib/audit";
import { db } from "@/lib/db";
import { parseResourceUrl } from "./embed";

/**
 * The controlled review workflow for learning resources.
 *
 *   DRAFT  -> submit ->  PENDING_REVIEW  -> a Curriculum Manager reviews ->  RECOMMENDED  -> an Academy Admin approves ->  APPROVED
 *                              |                                                  |
 *                  changes requested: back to DRAFT                      rejected: REJECTED          (APPROVED can be withdrawn: ARCHIVED)
 *
 * APPROVED is the only state learners ever see, and only an Academy Admin can put a resource there ("publish"). Every step
 * records who, when and why (the review table, the resource's own approver fields and the audit log), changes state with a
 * compare-and-set so two people acting at once cannot both succeed, and keeps the safeguards of the reviewed catalogue file:
 * https only, an approved host only, embedding only for YouTube, at most one PRIMARY resource per lesson.
 * Every call re-reads the acting account from the database and needs the named permission right now.
 */
export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };
const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });
const MIN_NOTE = 10;

export const proposalSchema = z.object({
  url: z.string().trim().min(8).max(500),
  title: z.string().trim().min(5, "Give the resource a title of at least five characters.").max(200),
  kind: z.enum(["VIDEO", "PLAYLIST", "DOCUMENTATION", "INTERACTIVE"]),
  durationMinutes: z.coerce.number().int().min(1).max(600).optional(),
  level: z.string().trim().max(40).optional(),
  licenceNote: z.string().trim().max(300).optional(),
  lesson: z.string().trim().min(3).max(40),
  role: z.enum(["PRIMARY", "SUPPLEMENTARY"]),
});
const noteSchema = z.string().trim().max(500);

type Load = { id: string; title: string; status: string; createdById: string | null; canonicalUrl: string };
async function load(tx: Pick<typeof db, "learningResource">, id: string): Promise<Load | null> {
  return tx.learningResource.findUnique({ where: { id }, select: { id: true, title: true, status: true, createdById: true, canonicalUrl: true } });
}
const wrongState = (r: Load, wanted: string) => fail(`This resource is ${r.status.toLowerCase().replace("_", " ")}, not ${wanted}.`);

/** Proposes a resource (a draft) for one lesson. Only creates links that cannot clash with an existing main resource. */
export async function proposeResource(actorId: string, input: unknown): Promise<Result<{ id: string }>> {
  const parsed = proposalSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the details.");
  const actor = await actorWith(actorId, "resources.write");
  if (!actor) return fail("You do not have permission to propose resources.");
  const p = parsed.data;
  const link = parseResourceUrl(p.url);
  if (!link.ok) return fail(link.error);
  if ((p.kind === "VIDEO" || p.kind === "PLAYLIST") && link.provider !== "youtube") return fail("Videos and playlists must be YouTube links. Use the documentation type for other pages.");
  if (p.kind === "VIDEO" && link.kind !== "video") return fail("That YouTube link is not a single video.");
  if (p.kind === "PLAYLIST" && link.kind !== "playlist") return fail("That YouTube link is not a playlist.");
  if ((p.kind === "DOCUMENTATION" || p.kind === "INTERACTIVE") && link.provider === "youtube") return fail("A YouTube link must be added as a video or playlist.");

  return db.$transaction(async (tx): Promise<Result<{ id: string }>> => {
    const existing = await tx.learningResource.findUnique({ where: { canonicalUrl: link.canonicalUrl }, select: { status: true, title: true } });
    if (existing) return fail(`That link is already in the catalogue as "${existing.title}" (${existing.status.toLowerCase().replace("_", " ")}).`);
    const mission = await tx.mission.findFirst({ where: { code: p.lesson, createdById: null, isPublished: true, category: "CURRICULUM_MISSION" }, select: { id: true, code: true } });
    if (!mission) return fail("Choose one of the published lessons.");
    if (p.role === "PRIMARY" && (await tx.missionResource.count({ where: { missionId: mission.id, role: "PRIMARY" } })) > 0) return fail(`${mission.code} already has a main resource. Propose this one as optional material, or withdraw the current one first.`);
    const created = await tx.learningResource.create({
      data: {
        canonicalUrl: link.canonicalUrl, provider: link.provider, kind: p.kind, title: p.title, durationMinutes: p.durationMinutes ?? null, level: p.level || null,
        licenceNote: p.licenceNote || null, embeddable: !!link.embedUrl && (p.kind === "VIDEO" || p.kind === "PLAYLIST"), status: "DRAFT", createdById: actor.id, fromCatalogueFile: false,
        missions: { create: { missionId: mission.id, role: p.role, position: p.role === "PRIMARY" ? 0 : 5 } },
      },
      select: { id: true },
    });
    await writeAudit({ actor, action: "RESOURCE_PROPOSED", targetType: "RESOURCE", targetId: created.id, targetLabel: p.title, after: { status: "DRAFT", lesson: mission.code, role: p.role, host: link.host } }, tx);
    return { ok: true, id: created.id };
  });
}

/** DRAFT to PENDING_REVIEW. By the person who proposed it, or an Academy Admin. */
export async function submitResource(actorId: string, id: string): Promise<Result> {
  const actor = await actorWith(actorId, "resources.write");
  if (!actor) return fail("You do not have permission to submit resources.");
  return db.$transaction(async (tx): Promise<Result> => {
    const r = await load(tx, id);
    if (!r) return fail("That resource does not exist.");
    if (r.createdById !== actor.id && actor.role !== "ADMIN") return fail("Only the person who proposed it can submit it.");
    const moved = await tx.learningResource.updateMany({ where: { id, status: "DRAFT" }, data: { status: "PENDING_REVIEW", submittedAt: new Date() } });
    if (moved.count !== 1) return wrongState(r, "a draft");
    await writeAudit({ actor, action: "RESOURCE_SUBMITTED", targetType: "RESOURCE", targetId: id, targetLabel: r.title, before: { status: r.status }, after: { status: "PENDING_REVIEW" } }, tx);
    return { ok: true };
  });
}

const reviewSchema = z.object({ decision: z.enum(["APPROVED", "CHANGES_REQUESTED", "REJECTED"]), note: noteSchema });

/** A Curriculum Manager's decision on a submitted resource. Approving only recommends it: an Academy Admin publishes. */
export async function reviewResource(actorId: string, id: string, input: unknown): Promise<Result<{ status: string }>> {
  const parsed = reviewSchema.safeParse(input);
  if (!parsed.success) return fail("Choose a decision and keep the note under 500 characters.");
  const actor = await actorWith(actorId, "resources.write");
  if (!actor) return fail("You do not have permission to review resources.");
  const { decision, note } = parsed.data;
  if (decision !== "APPROVED" && note.length < MIN_NOTE) return fail("Say what needs to change or why it is rejected (at least a few words).");
  return db.$transaction(async (tx): Promise<Result<{ status: string }>> => {
    const r = await load(tx, id);
    if (!r) return fail("That resource does not exist.");
    const own = r.createdById === actor.id;
    if (own && (actor.role !== "ADMIN" || note.length < MIN_NOTE)) return fail("You can't review a resource you proposed yourself. Ask another Curriculum Manager (an Academy Admin may review their own with a written reason).");
    const next = decision === "APPROVED" ? "RECOMMENDED" : decision === "REJECTED" ? "REJECTED" : "DRAFT";
    const moved = await tx.learningResource.updateMany({ where: { id, status: "PENDING_REVIEW" }, data: { status: next } });
    if (moved.count !== 1) return wrongState(r, "waiting for review");
    await tx.resourceReview.create({ data: { resourceId: id, reviewerName: actor.name, reviewerId: actor.id, decision, note: note || null, at: new Date() } });
    await writeAudit({ actor, action: "RESOURCE_REVIEWED", targetType: "RESOURCE", targetId: id, targetLabel: r.title, reason: note || null, before: { status: "PENDING_REVIEW" }, after: { status: next, decision, ownWork: own } }, tx);
    return { ok: true, status: next };
  });
}

const publishSchema = z.object({ note: noteSchema.default("") }); // the note is optional unless the publisher proposed it themselves

/** The Academy Admin's final approval: RECOMMENDED to APPROVED, which makes the resource visible to learners. */
export async function publishResource(actorId: string, id: string, input: unknown = {}): Promise<Result> {
  const parsed = publishSchema.safeParse(input);
  if (!parsed.success) return fail("Keep the note under 500 characters.");
  const actor = await actorWith(actorId, "resources.publish");
  if (!actor) return fail("Only an Academy Admin can publish a resource.");
  return db.$transaction(async (tx): Promise<Result> => {
    const r = await load(tx, id);
    if (!r) return fail("That resource does not exist.");
    const own = r.createdById === actor.id;
    if (own && parsed.data.note.length < MIN_NOTE) return fail("You proposed this resource yourself. Add a written reason to publish it.");
    const reviewed = await tx.resourceReview.count({ where: { resourceId: id, decision: "APPROVED" } });
    if (reviewed < 1) return fail("A Curriculum Manager's approval is needed first.");
    const now = new Date();
    const moved = await tx.learningResource.updateMany({ where: { id, status: "RECOMMENDED" }, data: { status: "APPROVED", approvedBy: actor.name, approvedAt: now } });
    if (moved.count !== 1) return wrongState(r, "recommended");
    await writeAudit({ actor, action: "RESOURCE_PUBLISHED", targetType: "RESOURCE", targetId: id, targetLabel: r.title, reason: parsed.data.note || null, before: { status: "RECOMMENDED" }, after: { status: "APPROVED", visibleToLearners: true, ownWork: own } }, tx);
    return { ok: true };
  });
}

/** The Academy Admin declines a recommended resource. */
export async function declineResource(actorId: string, id: string, input: unknown): Promise<Result> {
  const note = noteSchema.safeParse((input as { note?: unknown })?.note ?? "");
  const actor = await actorWith(actorId, "resources.publish");
  if (!actor) return fail("Only an Academy Admin can decline a recommended resource.");
  if (!note.success || note.data.length < MIN_NOTE) return fail("Say why it is declined (at least a few words).");
  return db.$transaction(async (tx): Promise<Result> => {
    const r = await load(tx, id);
    if (!r) return fail("That resource does not exist.");
    const moved = await tx.learningResource.updateMany({ where: { id, status: "RECOMMENDED" }, data: { status: "REJECTED" } });
    if (moved.count !== 1) return wrongState(r, "recommended");
    await tx.resourceReview.create({ data: { resourceId: id, reviewerName: actor.name, reviewerId: actor.id, decision: "REJECTED", note: note.data, at: new Date() } });
    await writeAudit({ actor, action: "RESOURCE_DECLINED", targetType: "RESOURCE", targetId: id, targetLabel: r.title, reason: note.data, before: { status: "RECOMMENDED" }, after: { status: "REJECTED" } }, tx);
    return { ok: true };
  });
}

/**
 * Takes a published resource away from learners straight away (APPROVED to ARCHIVED). From then on the resource belongs to the
 * Administration Centre: the catalogue file no longer changes it.
 */
export async function withdrawResource(actorId: string, id: string, input: unknown): Promise<Result> {
  const note = noteSchema.safeParse((input as { note?: unknown })?.note ?? "");
  const actor = await actorWith(actorId, "resources.publish");
  if (!actor) return fail("Only an Academy Admin can withdraw a published resource.");
  if (!note.success || note.data.length < MIN_NOTE) return fail("Say why it is being withdrawn (at least a few words).");
  return db.$transaction(async (tx): Promise<Result> => {
    const r = await load(tx, id);
    if (!r) return fail("That resource does not exist.");
    const moved = await tx.learningResource.updateMany({ where: { id, status: "APPROVED" }, data: { status: "ARCHIVED", fromCatalogueFile: false } });
    if (moved.count !== 1) return wrongState(r, "published");
    await writeAudit({ actor, action: "RESOURCE_WITHDRAWN", targetType: "RESOURCE", targetId: id, targetLabel: r.title, reason: note.data, before: { status: "APPROVED" }, after: { status: "ARCHIVED", visibleToLearners: false } }, tx);
    return { ok: true };
  });
}

export type WorkflowRow = {
  id: string; title: string; kind: string; provider: string; status: string; fromCatalogueFile: boolean; createdBy: string | null; createdById: string | null; submittedAt: Date | null;
  approvedBy: string | null; approvedAt: Date | null; lessons: { code: string; role: string }[]; reviews: { reviewer: string; decision: string; note: string | null; at: Date }[];
};

/** Resources with their lessons and review history, for the workflow board. Needs curriculum.view. */
export async function listWorkflow(actorId: string, statuses?: string[]): Promise<Result<{ rows: WorkflowRow[]; lessons: { code: string; title: string }[]; actor: Actor }>> {
  const actor = await actorWith(actorId, "curriculum.view");
  if (!actor) return fail("You do not have access to the curriculum.");
  const rows = await db.learningResource.findMany({
    where: statuses?.length ? { status: { in: statuses as never[] } } : {}, orderBy: [{ updatedAt: "desc" }], take: 150,
    select: {
      id: true, title: true, kind: true, provider: true, status: true, fromCatalogueFile: true, createdById: true, submittedAt: true, approvedBy: true, approvedAt: true,
      missions: { select: { role: true, mission: { select: { code: true } } } }, reviews: { orderBy: { at: "desc" }, take: 5, select: { reviewerName: true, decision: true, note: true, at: true } },
    },
  });
  const creators = await db.profile.findMany({ where: { userId: { in: [...new Set(rows.map((r) => r.createdById).filter((x): x is string => !!x))] } }, select: { userId: true, displayName: true } });
  const lessons = await db.mission.findMany({ where: { createdById: null, isPublished: true, category: "CURRICULUM_MISSION", code: { not: null } }, orderBy: [{ department: { sortOrder: "asc" } }, { sortOrder: "asc" }], select: { code: true, title: true } });
  return {
    ok: true, actor,
    lessons: lessons.map((l) => ({ code: l.code!, title: l.title })),
    rows: rows.map((r) => ({
      id: r.id, title: r.title, kind: r.kind, provider: r.provider, status: r.status, fromCatalogueFile: r.fromCatalogueFile, createdBy: creators.find((c) => c.userId === r.createdById)?.displayName ?? null, createdById: r.createdById,
      submittedAt: r.submittedAt, approvedBy: r.approvedBy, approvedAt: r.approvedAt, lessons: r.missions.map((m) => ({ code: m.mission.code ?? "", role: m.role })),
      reviews: r.reviews.map((v) => ({ reviewer: v.reviewerName, decision: v.decision, note: v.note, at: v.at })),
    })),
  };
}
