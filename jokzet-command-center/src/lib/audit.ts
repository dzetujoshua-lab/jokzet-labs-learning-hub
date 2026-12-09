import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/access";

/**
 * The administrative audit log: who did what, to what, when, why, and (where safe) what changed. Append-only (a database trigger
 * refuses updates and deletes). Never put a password, key, token, cookie or learner evidence in an entry: values under keys that
 * look like secrets are dropped, strings are cut short, and only small structured before/after values are kept.
 */
type Client = Prisma.TransactionClient | typeof db;

export type AuditEntry = {
  actor: Actor | { id: null; label: string }; // the command-line script has no account
  action: string; // e.g. ROLE_CHANGED
  targetType: "USER" | "RESOURCE" | "ASSESSMENT_JOB" | "LINK_CHECK" | "PROVIDER_CHECK" | "SYSTEM";
  targetId?: string | null;
  targetLabel?: string | null;
  reason?: string | null;
  before?: unknown;
  after?: unknown;
};

const SECRET_KEY = /pass(word)?|secret|token|api[-_]?key|cookie|authorization|credential|evidence/i;
const MAX_TEXT = 300;

/** Drops secret-looking keys, shortens long text, and keeps the result small. */
export function scrub(value: unknown, depth = 0): Prisma.InputJsonValue | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") return value.length > MAX_TEXT ? `${value.slice(0, MAX_TEXT)}…` : value;
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (value instanceof Date) return value.toISOString();
  if (depth >= 3) return null;
  if (Array.isArray(value)) return value.slice(0, 20).map((v) => scrub(v, depth + 1)) as Prisma.InputJsonValue;
  if (typeof value === "object") {
    const out: Record<string, Prisma.InputJsonValue | null> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>).slice(0, 30)) {
      if (SECRET_KEY.test(k)) continue;
      out[k] = scrub(v, depth + 1);
    }
    return out as Prisma.InputJsonValue;
  }
  return null;
}

const clip = (s: string | null | undefined, n: number) => (s ? (s.length > n ? `${s.slice(0, n)}…` : s) : null);

/** Writes one entry. Pass the open transaction when the action itself is in one, so the record and the change succeed or fail together. */
export async function writeAudit(entry: AuditEntry, client: Client = db): Promise<void> {
  const before = scrub(entry.before);
  const after = scrub(entry.after);
  await client.auditLog.create({
    data: {
      actorId: entry.actor.id, actorLabel: clip(entry.actor.label, 200)!, action: entry.action, targetType: entry.targetType,
      targetId: clip(entry.targetId, 100), targetLabel: clip(entry.targetLabel, 200), reason: clip(entry.reason, 500),
      ...(before === null ? {} : { before }), ...(after === null ? {} : { after }),
    },
  });
}
