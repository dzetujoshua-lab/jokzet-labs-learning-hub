import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { actorWith } from "@/lib/auth/access";
import { db } from "@/lib/db";

/** Reading the audit log. Needs "audit.view" (Academy Admins and System Operators). The log is append-only; nothing here can change it. */
export type Result<T> = ({ ok: true } & T) | { ok: false; error: string };
export const AUDIT_PAGE_SIZE = 40;

export const auditQuery = z.object({
  action: z.string().trim().max(60).optional(),
  type: z.string().trim().max(40).optional(),
  q: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).max(10_000).optional(),
});
export type AuditRow = { id: string; at: Date; actor: string; action: string; targetType: string; target: string | null; reason: string | null; before: unknown; after: unknown };
export type AuditPage = { rows: AuditRow[]; total: number; page: number; pages: number; actions: string[]; types: string[]; query: { action: string; type: string; q: string } };

export async function listAudit(actorId: string, input: unknown): Promise<Result<{ data: AuditPage }>> {
  if (!(await actorWith(actorId, "audit.view"))) return { ok: false, error: "You do not have access to the audit log." };
  const parsed = auditQuery.safeParse(input ?? {});
  const p = parsed.success ? parsed.data : {};
  const q = (p.q ?? "").replace(/[%_\\]/g, " ").replace(/\s+/g, " ").trim();
  const conditions: Prisma.AuditLogWhereInput[] = [];
  if (p.action) conditions.push({ action: p.action });
  if (p.type) conditions.push({ targetType: p.type });
  if (q.length >= 2) conditions.push({ OR: [{ actorLabel: { contains: q, mode: "insensitive" } }, { targetLabel: { contains: q, mode: "insensitive" } }, { reason: { contains: q, mode: "insensitive" } }] });
  const where: Prisma.AuditLogWhereInput = { AND: conditions };
  const total = await db.auditLog.count({ where });
  const pages = Math.max(1, Math.ceil(total / AUDIT_PAGE_SIZE));
  const page = Math.min(p.page ?? 1, pages);
  const [rows, actions, types] = await Promise.all([
    db.auditLog.findMany({ where, orderBy: { at: "desc" }, skip: (page - 1) * AUDIT_PAGE_SIZE, take: AUDIT_PAGE_SIZE }),
    db.auditLog.findMany({ distinct: ["action"], select: { action: true }, orderBy: { action: "asc" } }),
    db.auditLog.findMany({ distinct: ["targetType"], select: { targetType: true }, orderBy: { targetType: "asc" } }),
  ]);
  return {
    ok: true,
    data: {
      total, page, pages, actions: actions.map((a) => a.action), types: types.map((t) => t.targetType), query: { action: p.action ?? "", type: p.type ?? "", q },
      rows: rows.map((r) => ({ id: r.id, at: r.at, actor: r.actorLabel, action: r.action, targetType: r.targetType, target: r.targetLabel, reason: r.reason, before: r.before, after: r.after })),
    },
  };
}
