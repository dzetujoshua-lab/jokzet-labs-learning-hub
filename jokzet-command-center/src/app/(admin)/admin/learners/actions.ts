"use server";

import { revalidatePath } from "next/cache";
import { setLearnerActive } from "@/lib/admin/learners";
import { requirePermission } from "@/lib/auth/dal";

/** Suspends or restores a learner account. Needs "learners.suspend"; the service checks again and records the reason in the audit log. */
export async function setLearnerActiveAction(input: { email: string; active: boolean; reason: string }): Promise<{ ok: boolean; error?: string }> {
  const user = await requirePermission("learners.suspend");
  const r = await setLearnerActive(user.id, input);
  revalidatePath("/admin/learners");
  return r.ok ? { ok: true } : { ok: false, error: r.error };
}
