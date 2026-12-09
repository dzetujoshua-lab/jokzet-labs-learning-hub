import { db } from "@/lib/db";
import { can, ROLE_LABEL, type Permission, type Role } from "./permissions";

/**
 * The server-side check behind every administrative service. The acting account is re-read from the database (never trusted from a
 * page, a cookie or a request body) and must hold the permission right now, so a revoked role stops working at once.
 */
export type Actor = { id: string; email: string; role: Role; name: string; label: string };

export async function actorWith(actorId: string | null | undefined, permission: Permission): Promise<Actor | null> {
  if (!actorId) return null;
  const u = await db.user.findUnique({ where: { id: actorId }, select: { id: true, email: true, role: true, isActive: true, profile: { select: { displayName: true } } } });
  if (!u || !u.isActive || !can(u.role, permission)) return null;
  const name = u.profile?.displayName?.trim() || u.email;
  return { id: u.id, email: u.email, role: u.role, name, label: `${ROLE_LABEL[u.role]} ${u.email}` };
}
