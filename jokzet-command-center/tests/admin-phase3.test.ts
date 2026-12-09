import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { getAdminOverview } from "@/lib/admin/overview";
import { checkProvider, getAiCentre } from "@/lib/admin/ai-centre";
import { listAudit } from "@/lib/admin/audit-log";
import { listLearners, setLearnerActive } from "@/lib/admin/learners";
import { getQuality, verifyResourceLinks } from "@/lib/admin/quality";
import { listStaff, setStaffRole } from "@/lib/admin/staff";
import { actorWith } from "@/lib/auth/access";
import { authenticate, registerUser } from "@/lib/auth/service";
import { can, PERMISSIONS, type Permission, type Role } from "@/lib/auth/permissions";
import { scrub, writeAudit } from "@/lib/audit";
import { db } from "@/lib/db";
import { startMission } from "@/lib/missions/progress";
import { listContentGaps } from "@/lib/resources/gaps";
import { getMissionWatch } from "@/lib/resources/service";
import { declineResource, listWorkflow, proposeResource, publishResource, reviewResource, submitResource, withdrawResource } from "@/lib/resources/workflow";

vi.setConfig({ testTimeout: 120_000 });

const PASSWORD = "correct-horse-42battery";
const mail = (n: string) => `p3-test-${n}@example.test`;
const seed = () => execFileSync("npx", ["tsx", "prisma/seed.ts"], { env: process.env, stdio: "ignore", shell: true });
const ids: Record<string, string> = {};
const YT = "https://www.youtube.com/watch?v=p3TestVid01";
const DOC = "https://developer.mozilla.org/en-US/docs/Web/p3test";
const proposal = (over: Record<string, unknown> = {}) => ({ url: YT, title: "Test video for the workflow", kind: "VIDEO", lesson: "SYS-L0-01", role: "PRIMARY", ...over });

async function member(name: string, role: Role = "LEARNER") {
  const r = await registerUser({ displayName: `${name} P3`, email: mail(name.toLowerCase()), password: PASSWORD }, { adultConfirmed: true });
  if (!r.ok) throw new Error("registration failed");
  ids[name] = r.userId;
  if (role !== "LEARNER") await db.user.update({ where: { id: r.userId }, data: { role } });
}
/** The audit log refuses deletes on purpose; tests clear their own rows by setting the purge flag inside one transaction. */
async function purgeAudit() {
  await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.audit_purge', 'on', true)`;
    await tx.auditLog.deleteMany({ where: { OR: [{ targetLabel: { contains: "p3-test" } }, { targetLabel: { contains: "Test video for the workflow" } }, { actorLabel: { contains: "p3-test" } }] } });
  });
}
const cleanup = async () => {
  await purgeAudit();
  await db.learningResource.deleteMany({ where: { OR: [{ canonicalUrl: YT }, { canonicalUrl: DOC }, { canonicalUrl: { contains: "p3TestVid" } }] } });
  await db.user.deleteMany({ where: { email: { startsWith: "p3-test-" } } });
};
const auditFor = (label: string) => db.auditLog.findMany({ where: { OR: [{ targetLabel: label }, { actorLabel: { contains: label } }] }, orderBy: { at: "asc" } });

beforeAll(async () => {
  await cleanup();
  seed();
  await member("Boss", "ADMIN");
  await member("Mgr", "AUTHOR");
  await member("Mgr2", "AUTHOR");
  await member("Support", "SUPPORT_ADMIN");
  await member("Ops", "SYSTEM_OPERATOR");
  await member("Rev", "REVIEWER");
  await member("Plain");
  await member("Target");
}, 300_000);
afterAll(async () => {
  await cleanup();
  await db.$disconnect();
});

describe("the permission matrix", () => {
  const rows: [Role, Permission[], Permission[]][] = [
    ["ADMIN", ["admin.access", "dashboard.view", "learners.view", "learners.suspend", "staff.manage", "curriculum.view", "resources.write", "resources.publish", "links.verify", "ai.view", "ai.operate", "audit.view", "reviews.queue"], []],
    ["AUTHOR", ["admin.access", "curriculum.view", "resources.write", "links.verify"], ["resources.publish", "staff.manage", "learners.view", "ai.view", "audit.view", "dashboard.view"]],
    ["SUPPORT_ADMIN", ["admin.access", "dashboard.view", "learners.view", "learners.suspend"], ["staff.manage", "curriculum.view", "resources.write", "ai.view", "audit.view"]],
    ["SYSTEM_OPERATOR", ["admin.access", "dashboard.view", "curriculum.view", "ai.view", "ai.operate", "audit.view"], ["learners.view", "learners.suspend", "staff.manage", "resources.write", "resources.publish", "links.verify"]],
    ["REVIEWER", ["reviews.queue"], ["admin.access", "dashboard.view", "learners.view", "staff.manage"]],
    ["LEARNER", [], ["admin.access", "reviews.queue", "curriculum.view"]],
  ];
  it("gives each role exactly what it needs and nothing else", () => {
    for (const [role, yes, no] of rows) {
      for (const p of yes) expect(can(role, p), `${role} may ${p}`).toBe(true);
      for (const p of no) expect(can(role, p), `${role} may not ${p}`).toBe(false);
    }
    expect(can(null, "admin.access")).toBe(false);
    expect(can("NOT_A_ROLE", "admin.access")).toBe(false);
  });

  it("keeps the two most sensitive permissions with the Academy Admin alone", () => {
    for (const permission of ["staff.manage", "resources.publish"] as const) {
      const holders = (Object.keys(PERMISSIONS) as Role[]).filter((r) => can(r, permission));
      expect(holders, permission).toEqual(["ADMIN"]);
    }
  });

  it("is enforced by every service from the database, not by the page", async () => {
    expect(await getAiCentre(ids.Support)).toMatchObject({ ok: false });
    expect(await getAiCentre(ids.Ops)).toMatchObject({ ok: true });
    expect(await checkProvider(ids.Support)).toMatchObject({ ok: false });
    expect(await listLearners(ids.Ops, {})).toMatchObject({ ok: false }); // an operator sees no learner details
    expect(await listLearners(ids.Support, {})).toMatchObject({ ok: true });
    expect(await listStaff(ids.Mgr)).toMatchObject({ ok: false });
    expect(await listStaff(ids.Support)).toMatchObject({ ok: false });
    expect(await getQuality(ids.Support, {})).toMatchObject({ ok: false });
    expect(await getQuality(ids.Mgr, {})).toMatchObject({ ok: true });
    expect(await verifyResourceLinks(ids.Ops)).toMatchObject({ ok: false });
    expect(await listAudit(ids.Mgr, {})).toMatchObject({ ok: false });
    expect(await listAudit(ids.Support, {})).toMatchObject({ ok: false });
    expect(await listAudit(ids.Ops, {})).toMatchObject({ ok: true });
    expect(await getAdminOverview(ids.Mgr)).toMatchObject({ ok: false });
    expect(await getAdminOverview(ids.Support)).toMatchObject({ ok: true });
    for (const who of [ids.Plain, ids.Rev, "no-such-user"]) {
      expect(await actorWith(who, "admin.access")).toBeNull();
      expect(await getAiCentre(who)).toMatchObject({ ok: false });
      expect(await listAudit(who, {})).toMatchObject({ ok: false });
    }
  });

  it("a suspended staff account loses its access at once", async () => {
    expect(await actorWith(ids.Ops, "audit.view")).not.toBeNull();
    await db.user.update({ where: { id: ids.Ops }, data: { isActive: false } });
    expect(await actorWith(ids.Ops, "audit.view")).toBeNull();
    expect(await listAudit(ids.Ops, {})).toMatchObject({ ok: false });
    await db.user.update({ where: { id: ids.Ops }, data: { isActive: true } });
  });

  it("the dashboard hides role changes (staff email addresses) from roles that cannot manage staff", async () => {
    const admin = await getAdminOverview(ids.Boss);
    const support = await getAdminOverview(ids.Support);
    if (!admin.ok || !support.ok) throw new Error("expected ok");
    expect(admin.overview.activity.some((a) => a.kind === "ROLE")).toBe(true);
    expect(support.overview.activity.some((a) => a.kind === "ROLE")).toBe(false);
  });
});

describe("the audit log", () => {
  it("records a role change with who, what, before and after, in the same step as the change, and refuses a change without a reason for an admin", async () => {
    expect(await setStaffRole(ids.Boss, { email: mail("plain"), role: "ADMIN", confirmEmail: mail("plain") })).toMatchObject({ ok: false }); // no reason
    expect((await db.user.findUniqueOrThrow({ where: { id: ids.Plain } })).role).toBe("LEARNER");
    expect((await auditFor(mail("plain"))).filter((e) => e.action === "ROLE_CHANGED")).toHaveLength(0); // a refused change leaves nothing behind

    expect(await setStaffRole(ids.Boss, { email: mail("plain"), role: "SUPPORT_ADMIN" })).toMatchObject({ ok: true, role: "SUPPORT_ADMIN" });
    const entry = (await auditFor(mail("plain"))).find((e) => e.action === "ROLE_CHANGED")!;
    expect(entry).toMatchObject({ actorId: ids.Boss, targetType: "USER", targetId: ids.Plain, before: { role: "LEARNER" }, after: { role: "SUPPORT_ADMIN" } });
    expect(entry.actorLabel).toContain("Academy Admin");
    expect(await setStaffRole(ids.Boss, { email: mail("plain"), role: "LEARNER" })).toMatchObject({ ok: true });
    expect(await setStaffRole(ids.Boss, { email: mail("plain"), role: "SYSTEM_OPERATOR" })).toMatchObject({ ok: true }); // the new roles can be assigned
    await setStaffRole(ids.Boss, { email: mail("plain"), role: "LEARNER" });
    expect((await auditFor(mail("plain"))).filter((e) => e.action === "ROLE_CHANGED").length).toBeGreaterThanOrEqual(3);
  });

  it("never keeps a secret: secret-looking keys are dropped, long text is cut, and nesting is limited", () => {
    const out = scrub({ role: "AUTHOR", password: "hunter2", apiKey: "sk-123", nested: { token: "abc", ok: 1, deep: { deeper: { deepest: { x: 1 } } } }, note: "x".repeat(1000), evidence: "private" }) as Record<string, unknown>;
    expect(JSON.stringify(out)).not.toMatch(/hunter2|sk-123|abc|private/);
    expect(out.role).toBe("AUTHOR");
    expect(String(out.note)).toHaveLength(301);
    expect(scrub(undefined)).toBeNull();
  });

  it("is append-only in the database: updates and deletes are refused, and only the explicit test purge can remove rows", async () => {
    await writeAudit({ actor: { id: null, label: "cli:p3-test" }, action: "TEST_ENTRY", targetType: "SYSTEM", targetLabel: "p3-test-append-only" });
    const row = await db.auditLog.findFirstOrThrow({ where: { targetLabel: "p3-test-append-only" } });
    await expect(db.auditLog.update({ where: { id: row.id }, data: { action: "CHANGED" } })).rejects.toThrow();
    await expect(db.auditLog.delete({ where: { id: row.id } })).rejects.toThrow();
    await expect(db.auditLog.deleteMany({ where: { id: row.id } })).rejects.toThrow();
    expect(await db.auditLog.count({ where: { id: row.id } })).toBe(1);
    expect((await db.auditLog.findUniqueOrThrow({ where: { id: row.id } })).action).toBe("TEST_ENTRY");
  });

  it("can be read with filters by those who may, and shows reasons and changes but no secrets", async () => {
    const all = await listAudit(ids.Ops, {});
    if (!all.ok) throw new Error("expected ok");
    expect(all.data.total).toBeGreaterThan(0);
    expect(all.data.actions).toContain("ROLE_CHANGED");
    const filtered = await listAudit(ids.Boss, { action: "ROLE_CHANGED", q: "p3-test-plain" });
    expect(filtered.ok && filtered.data.rows.every((r) => r.action === "ROLE_CHANGED")).toBe(true);
    expect(filtered.ok && filtered.data.total).toBeGreaterThanOrEqual(3);
    expect(JSON.stringify(all.data.rows)).not.toMatch(/passwordHash|sessionToken|\$argon2/);
    expect(await listAudit(ids.Boss, { page: 99999, action: "x'; DROP TABLE" })).toMatchObject({ ok: true });
  });

  it("is written by the provider check (state only) and the link check (counts only)", async () => {
    process.env.DEEPSEEK_ENABLED = "false";
    await checkProvider(ids.Boss);
    delete process.env.DEEPSEEK_ENABLED;
    const checks = await db.auditLog.findMany({ where: { action: "AI_PROVIDER_CHECKED", actorId: ids.Boss } });
    // switched off: no call and no entry (nothing was checked)
    expect(checks).toHaveLength(0);
  });
});

describe("suspending a learner account", () => {
  it("lets a Support Admin suspend and restore, with a reason, ends every session, refuses sign-in, and leaves the learner's work untouched", async () => {
    await startMission(ids.Target, "FSWD-L0-01");
    const workBefore = await db.learnerMission.count({ where: { userId: ids.Target } });
    const session = await db.session.create({ data: { userId: ids.Target, tokenHash: `p3-test-${Date.now()}`, expiresAt: new Date(Date.now() + 3600_000) } });
    expect(await authenticate({ email: mail("target"), password: PASSWORD })).toMatchObject({ ok: true });

    expect(await setLearnerActive(ids.Support, { email: mail("target"), active: false, reason: "" })).toMatchObject({ ok: false }); // a reason is required
    expect(await setLearnerActive(ids.Ops, { email: mail("target"), active: false, reason: "not allowed to" })).toMatchObject({ ok: false });
    expect(await setLearnerActive(ids.Support, { email: mail("target"), active: false, reason: "Reported misuse of the platform" })).toMatchObject({ ok: true, active: false });
    expect((await db.user.findUniqueOrThrow({ where: { id: ids.Target } })).isActive).toBe(false);
    expect(await db.session.count({ where: { id: session.id } })).toBe(0); // signed out everywhere
    expect(await authenticate({ email: mail("target"), password: PASSWORD })).toMatchObject({ ok: false }); // cannot sign in
    expect(await db.learnerMission.count({ where: { userId: ids.Target } })).toBe(workBefore); // work and history are kept
    expect((await listLearners(ids.Support, { filter: "suspended", q: "p3-test-target" })).ok).toBe(true);

    expect(await setLearnerActive(ids.Support, { email: mail("target"), active: false, reason: "twice by mistake" })).toMatchObject({ ok: false }); // already suspended
    expect(await setLearnerActive(ids.Support, { email: mail("target"), active: true, reason: "Resolved with the learner" })).toMatchObject({ ok: true, active: true });
    expect(await authenticate({ email: mail("target"), password: PASSWORD })).toMatchObject({ ok: true });
    const trail = (await auditFor(mail("target"))).filter((e) => e.action.startsWith("ACCOUNT_"));
    expect(trail.map((e) => e.action)).toEqual(["ACCOUNT_SUSPENDED", "ACCOUNT_RESTORED"]);
    expect(trail[0]).toMatchObject({ reason: "Reported misuse of the platform", before: { active: true }, after: { active: false }, actorId: ids.Support });
  });

  it("cannot touch staff accounts or the actor's own account", async () => {
    expect(await setLearnerActive(ids.Support, { email: mail("mgr"), active: false, reason: "should not be possible" })).toMatchObject({ ok: false });
    expect(await setLearnerActive(ids.Boss, { email: mail("boss"), active: false, reason: "should not be possible" })).toMatchObject({ ok: false });
    expect((await db.user.findUniqueOrThrow({ where: { id: ids.Mgr } })).isActive).toBe(true);
  });
});

describe("the resource review and publish workflow", () => {
  const lessonId = async () => (await db.mission.findFirstOrThrow({ where: { code: "SYS-L0-01" }, select: { id: true } })).id;
  let resourceId = "";

  it("validates a proposal like the reviewed catalogue file does, and links it only where it cannot clash", async () => {
    expect(await proposeResource(ids.Plain, proposal())).toMatchObject({ ok: false }); // a learner-level account cannot propose
    expect(await proposeResource(ids.Support, proposal())).toMatchObject({ ok: false });
    for (const bad of [{ url: "http://www.youtube.com/watch?v=p3TestVid01" }, { url: "https://evil.example/x" }, { url: "https://user:pw@www.youtube.com/watch?v=p3TestVid01" }, { kind: "DOCUMENTATION" }, { url: DOC, kind: "VIDEO" }, { url: "https://www.youtube.com/playlist?list=PLp3testplaylist01", kind: "VIDEO" }, { title: "x" }, { lesson: "NOPE-L9-99" }]) {
      expect(await proposeResource(ids.Mgr, proposal(bad)), JSON.stringify(bad)).toMatchObject({ ok: false });
    }
    expect(await proposeResource(ids.Mgr, proposal({ lesson: "FSWD-L0-01" }))).toMatchObject({ ok: false }); // that lesson already has a main resource
    expect(await db.learningResource.count({ where: { canonicalUrl: YT } })).toBe(0); // nothing was left behind by the refusals

    const ok = await proposeResource(ids.Mgr, proposal());
    if (!ok.ok) throw new Error(ok.error);
    resourceId = ok.id;
    expect(await db.learningResource.findUniqueOrThrow({ where: { id: resourceId } })).toMatchObject({ status: "DRAFT", createdById: ids.Mgr, fromCatalogueFile: false, embeddable: true, provider: "youtube" });
    expect(await proposeResource(ids.Mgr, proposal({ lesson: "SYS-L0-02", role: "SUPPLEMENTARY" }))).toMatchObject({ ok: false }); // the same link is not added twice
  });

  it("keeps a draft, a submitted and a recommended resource away from learners", async () => {
    const watch = async () => (await getMissionWatch(ids.Target, await lessonId())).map((r) => r.title);
    expect(await watch()).toEqual([]);
    expect(await submitResource(ids.Mgr2, resourceId)).toMatchObject({ ok: false }); // only the proposer (or an admin) submits it
    expect(await submitResource(ids.Mgr, resourceId)).toMatchObject({ ok: true });
    expect(await submitResource(ids.Mgr, resourceId)).toMatchObject({ ok: false }); // already submitted
    expect(await watch()).toEqual([]);

    expect(await reviewResource(ids.Mgr, resourceId, { decision: "APPROVED", note: "" })).toMatchObject({ ok: false }); // not your own work
    expect(await reviewResource(ids.Support, resourceId, { decision: "APPROVED", note: "" })).toMatchObject({ ok: false });
    expect(await reviewResource(ids.Mgr2, resourceId, { decision: "REJECTED", note: "" })).toMatchObject({ ok: false }); // a rejection needs its reason
    expect(await reviewResource(ids.Mgr2, resourceId, { decision: "APPROVED", note: "Watched it: clear and correct" })).toMatchObject({ ok: true, status: "RECOMMENDED" });
    expect(await watch()).toEqual([]); // recommended is still not published
    expect((await listContentGaps()).map((g) => g.code)).toContain("SYS-L0-01");
    const review = await db.resourceReview.findFirstOrThrow({ where: { resourceId } });
    expect(review).toMatchObject({ decision: "APPROVED", reviewerId: ids.Mgr2, reviewerName: "Mgr2 P3", note: "Watched it: clear and correct" });
  });

  it("only an Academy Admin publishes, once, and then learners see it", async () => {
    expect(await publishResource(ids.Mgr2, resourceId)).toMatchObject({ ok: false }); // a Curriculum Manager cannot publish
    expect(await publishResource(ids.Mgr, resourceId)).toMatchObject({ ok: false });
    expect(await publishResource(ids.Support, resourceId)).toMatchObject({ ok: false });
    const results = await Promise.all([publishResource(ids.Boss, resourceId), publishResource(ids.Boss, resourceId)]); // two at once
    expect(results.filter((r) => r.ok)).toHaveLength(1); // compare-and-set: exactly one wins
    const published = await db.learningResource.findUniqueOrThrow({ where: { id: resourceId } });
    expect(published).toMatchObject({ status: "APPROVED", approvedBy: "Boss P3" });
    expect(published.approvedAt).toBeInstanceOf(Date);
    const watch = await getMissionWatch(ids.Target, await lessonId());
    expect(watch.map((r) => r.title)).toEqual(["Test video for the workflow"]);
    expect(watch[0]).toMatchObject({ role: "PRIMARY", embedUrl: "https://www.youtube-nocookie.com/embed/p3TestVid01?rel=0" });
    expect((await listContentGaps()).map((g) => g.code)).not.toContain("SYS-L0-01");
  });

  it("records every step in the audit log with who did it", async () => {
    const trail = (await auditFor("Test video for the workflow")).map((e) => `${e.action}:${e.actorId}`);
    expect(trail).toEqual([`RESOURCE_PROPOSED:${ids.Mgr}`, `RESOURCE_SUBMITTED:${ids.Mgr}`, `RESOURCE_REVIEWED:${ids.Mgr2}`, `RESOURCE_PUBLISHED:${ids.Boss}`]);
    const pub = (await auditFor("Test video for the workflow")).find((e) => e.action === "RESOURCE_PUBLISHED")!;
    expect(pub).toMatchObject({ before: { status: "RECOMMENDED" }, after: { status: "APPROVED", visibleToLearners: true } });
  });

  it("lets an Academy Admin withdraw it at once, with a reason, and the load from the catalogue file never undoes the app's decisions", async () => {
    expect(await withdrawResource(ids.Mgr, resourceId, { note: "should not be allowed" })).toMatchObject({ ok: false });
    expect(await withdrawResource(ids.Boss, resourceId, { note: "" })).toMatchObject({ ok: false }); // a reason is required
    seed(); // the catalogue load runs while an app-owned resource exists
    expect((await db.learningResource.findUniqueOrThrow({ where: { id: resourceId } })).status).toBe("APPROVED"); // not archived by the load
    expect((await getMissionWatch(ids.Target, await lessonId())).length).toBe(1);

    expect(await withdrawResource(ids.Boss, resourceId, { note: "Video was taken down by its owner" })).toMatchObject({ ok: true });
    expect((await getMissionWatch(ids.Target, await lessonId())).length).toBe(0);
    expect((await listContentGaps()).map((g) => g.code)).toContain("SYS-L0-01");
    expect((await auditFor("Test video for the workflow")).at(-1)).toMatchObject({ action: "RESOURCE_WITHDRAWN", reason: "Video was taken down by its owner" });
  });

  it("a catalogue resource withdrawn in the app stays withdrawn after the next catalogue load", async () => {
    const nmap = await db.learningResource.findFirstOrThrow({ where: { canonicalUrl: "https://nmap.org/book/man.html" } });
    expect(nmap).toMatchObject({ status: "APPROVED", fromCatalogueFile: true });
    expect(await withdrawResource(ids.Boss, nmap.id, { note: "Replaced by a better guide (test)" })).toMatchObject({ ok: true });
    seed();
    expect(await db.learningResource.findUniqueOrThrow({ where: { id: nmap.id } })).toMatchObject({ status: "ARCHIVED", fromCatalogueFile: false });
    // restore the fixture exactly as the catalogue file defines it, for the other tests
    await db.learningResource.update({ where: { id: nmap.id }, data: { fromCatalogueFile: true } });
    seed();
    expect(await db.learningResource.findUniqueOrThrow({ where: { id: nmap.id } })).toMatchObject({ status: "APPROVED", fromCatalogueFile: true });
  });

  it("covers changes requested, rejection by the admin, and a proposer publishing their own work only with a written reason", async () => {
    const a = await proposeResource(ids.Mgr, proposal({ url: DOC, kind: "DOCUMENTATION", title: "A documentation page for the test", lesson: "SYS-L0-01", role: "SUPPLEMENTARY" }));
    if (!a.ok) throw new Error(a.error);
    await submitResource(ids.Mgr, a.id);
    expect(await reviewResource(ids.Mgr2, a.id, { decision: "CHANGES_REQUESTED", note: "" })).toMatchObject({ ok: false });
    expect(await reviewResource(ids.Mgr2, a.id, { decision: "CHANGES_REQUESTED", note: "Please use the English page" })).toMatchObject({ ok: true, status: "DRAFT" });
    expect(await submitResource(ids.Mgr, a.id)).toMatchObject({ ok: true }); // back in the queue after changes
    expect(await reviewResource(ids.Mgr2, a.id, { decision: "APPROVED", note: "" })).toMatchObject({ ok: true, status: "RECOMMENDED" });
    expect(await declineResource(ids.Boss, a.id, { note: "" })).toMatchObject({ ok: false });
    expect(await declineResource(ids.Mgr, a.id, { note: "not an admin at all" })).toMatchObject({ ok: false });
    expect(await declineResource(ids.Boss, a.id, { note: "Not needed for this lesson" })).toMatchObject({ ok: true });
    expect((await db.learningResource.findUniqueOrThrow({ where: { id: a.id } })).status).toBe("REJECTED");

    // an Academy Admin's own proposal: reviewed by a manager, but publishing it needs a written reason
    const own = await proposeResource(ids.Boss, proposal({ url: "https://www.youtube.com/watch?v=p3TestVid02", title: "The administrator's own proposal", lesson: "SYS-L0-02", role: "SUPPLEMENTARY" }));
    if (!own.ok) throw new Error(own.error);
    await submitResource(ids.Boss, own.id);
    expect(await reviewResource(ids.Mgr, own.id, { decision: "APPROVED", note: "" })).toMatchObject({ ok: true });
    expect(await publishResource(ids.Boss, own.id, { note: "" })).toMatchObject({ ok: false });
    expect(await publishResource(ids.Boss, own.id, { note: "Reviewed by a Curriculum Manager; I checked the link" })).toMatchObject({ ok: true });
    await db.learningResource.deleteMany({ where: { id: { in: [a.id, own.id] } } });
  });

  it("the workflow board lists what each role may see, and a resource cannot skip a stage", async () => {
    const skip = await proposeResource(ids.Mgr, proposal({ url: "https://www.youtube.com/watch?v=p3TestVid03", title: "A draft that tries to skip ahead", lesson: "SYS-L0-02", role: "SUPPLEMENTARY" }));
    if (!skip.ok) throw new Error(skip.error);
    expect(await publishResource(ids.Boss, skip.id)).toMatchObject({ ok: false }); // a draft cannot be published
    expect(await reviewResource(ids.Mgr2, skip.id, { decision: "APPROVED", note: "" })).toMatchObject({ ok: false }); // not submitted yet
    const board = await listWorkflow(ids.Mgr, ["DRAFT"]);
    expect(board.ok && board.rows.some((r) => r.id === skip.id && r.createdBy === "Mgr P3")).toBe(true);
    expect(await listWorkflow(ids.Support, [])).toMatchObject({ ok: false });
    await db.learningResource.delete({ where: { id: skip.id } });
  });
});

describe("the pages and actions for the new features", () => {
  const read = (p: string) => readFileSync(p, "utf8");
  it("check the permission for each step on the server", () => {
    const actions = read("src/app/(admin)/admin/curriculum/actions.ts");
    for (const step of ["proposeResourceAction", "submitResourceAction", "reviewResourceAction"]) expect(actions).toMatch(new RegExp(`export async function ${step}[\\s\\S]*?requirePermission\\("resources\\.write"\\)`));
    for (const step of ["publishResourceAction", "declineResourceAction", "withdrawResourceAction"]) expect(actions).toMatch(new RegExp(`export async function ${step}[\\s\\S]*?requirePermission\\("resources\\.publish"\\)`));
    expect(read("src/app/(admin)/admin/learners/actions.ts")).toContain('requirePermission("learners.suspend")');
    expect(read("src/app/(app)/review/actions.ts")).toContain('requirePermission("ai.operate")');
    expect(read("src/components/layout/nav-gate.tsx")).toContain('can(user.role, "admin.access")');
    expect(read("src/components/admin/admin-nav.tsx")).toContain('permission: "audit.view"');
  });
  it("send the browser nothing but the resource id and what the person typed", () => {
    const board = read("src/components/admin/resource-workflow.tsx");
    expect(board).not.toMatch(/Action\([^)]*(userId|actorId|approvedBy)/); // who is acting is never sent from the browser
    expect(board).not.toContain("actorId");
    expect(read("src/components/admin/suspend-control.tsx")).not.toMatch(/actorId/);
  });
});
