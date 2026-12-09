"use server";

import { revalidatePath } from "next/cache";
import { verifyResourceLinks, type LinkCheck } from "@/lib/admin/quality";
import { requirePermission } from "@/lib/auth/dal";
import { declineResource, proposeResource, publishResource, reviewResource, submitResource, withdrawResource } from "@/lib/resources/workflow";

type Done = { ok: boolean; error?: string };

/** Opens each approved resource's link once and records the date for those that answer. Needs "links.verify". */
export async function verifyLinksAction(): Promise<{ ok: true; result: LinkCheck } | { ok: false; error: string }> {
  const admin = await requirePermission("links.verify");
  const r = await verifyResourceLinks(admin.id);
  revalidatePath("/admin/curriculum");
  return r.ok ? { ok: true, result: r.result } : { ok: false, error: r.error };
}

const done = (r: { ok: true } | { ok: false; error: string }): Done => {
  revalidatePath("/admin/curriculum");
  return r.ok ? { ok: true } : { ok: false, error: r.error };
};

/**
 * One server action per workflow step. Each checks the permission for its step here and again inside the service, which re-reads the
 * account from the database. The browser only ever sends the resource id and what the person typed, never who they are.
 */
export async function proposeResourceAction(input: unknown): Promise<Done> {
  const user = await requirePermission("resources.write");
  return done(await proposeResource(user.id, input));
}
export async function submitResourceAction(id: string): Promise<Done> {
  const user = await requirePermission("resources.write");
  return done(await submitResource(user.id, String(id).slice(0, 64)));
}
export async function reviewResourceAction(id: string, input: unknown): Promise<Done> {
  const user = await requirePermission("resources.write");
  return done(await reviewResource(user.id, String(id).slice(0, 64), input));
}
export async function publishResourceAction(id: string, input: unknown): Promise<Done> {
  const user = await requirePermission("resources.publish");
  return done(await publishResource(user.id, String(id).slice(0, 64), input));
}
export async function declineResourceAction(id: string, input: unknown): Promise<Done> {
  const user = await requirePermission("resources.publish");
  return done(await declineResource(user.id, String(id).slice(0, 64), input));
}
export async function withdrawResourceAction(id: string, input: unknown): Promise<Done> {
  const user = await requirePermission("resources.publish");
  return done(await withdrawResource(user.id, String(id).slice(0, 64), input));
}
