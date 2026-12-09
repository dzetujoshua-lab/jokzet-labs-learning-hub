import type { Metadata } from "next";
import { AssignRoleForm, ScopeControl } from "@/components/admin/staff-controls";
import { listStaff } from "@/lib/admin/staff";
import { requirePermission } from "@/lib/auth/dal";
import { PERMISSIONS, ROLE_LABEL, ROLE_SUMMARY } from "@/lib/auth/permissions";

export const metadata: Metadata = { title: "Administration Centre · Staff and roles" };

const when = (d: Date) => d.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Accra" });
const ACTION: Record<string, string> = { GRANTED: "Role granted", REVOKED: "Role removed", SCOPE_ADDED: "Department added", SCOPE_REMOVED: "Department removed" };

export default async function StaffPage({ searchParams }: PageProps<"/admin/staff">) {
  const admin = await requirePermission("staff.manage");
  const params = await searchParams;
  const pick = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const q = pick(params.q)?.trim() ?? "";
  const r = await listStaff(admin.id, q);
  if (!r.ok) return null;
  const roles = (["ADMIN", "AUTHOR", "REVIEWER", "SUPPORT_ADMIN", "SYSTEM_OPERATOR"] as const);
  return (
    <div className="space-y-5">
      <header>
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[hsl(var(--admin-cyan))]">Administration Centre</p>
        <h1 className="mt-2 font-display text-[28px] font-semibold tracking-tight text-foreground">Staff and roles</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Curriculum Managers review learning resources, frameworks and syllabus drafts. Academy Admins give the final approval before anything is published. Assessment Reviewers evaluate learner submissions, only in the departments you give them. Support Admins help learners; System Operators watch the AI and the audit log.</p>
      </header>

      <section className="glass p-5" aria-labelledby="assign-h">
        <p id="assign-h" className="mono-label">Assign a role</p>
        <p className="mb-4 mt-1.5 text-xs text-muted-foreground">The person must already have an account. You can&apos;t change your own role, and the last Academy Admin can&apos;t be removed. Every change is recorded in the audit log with who made it.</p>
        <AssignRoleForm initialRole={pick(params.role)} />
      </section>

      <section className="glass overflow-hidden" aria-labelledby="perm-h">
        <div className="border-b border-border/60 px-5 py-4"><h2 id="perm-h" className="font-display text-sm text-foreground">What each role can do</h2></div>
        <ul>
          {roles.map((role) => (
            <li key={role} className="border-b border-border/60 px-5 py-3 last:border-0">
              <p className="text-sm text-foreground">{ROLE_LABEL[role]} <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">· {PERMISSIONS[role].length} permissions</span></p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{ROLE_SUMMARY[role]}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="glass overflow-hidden" aria-labelledby="staff-h">
        <div className="border-b border-border/60 px-5 py-4"><p id="staff-h" className="mono-label">{q ? `Staff matching “${q}”` : "Current staff"} · {r.staff.length}</p></div>
        {r.staff.length ? (
          <ul>
            {r.staff.map((s) => (
              <li key={s.id} className="border-b border-border/60 px-5 py-3 last:border-0">
                <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                  <span className="min-w-0 flex-1 text-sm text-foreground">{s.displayName} <span className="text-muted-foreground">· {s.email}</span></span>
                  {!s.active ? <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-destructive">Suspended</span> : null}
                  <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[hsl(var(--admin-cyan))]">{s.label}</span>
                </div>
                {s.role === "REVIEWER" ? <ScopeControl email={s.email} scopes={s.scopes} departments={r.departments} /> : null}
              </li>
            ))}
          </ul>
        ) : <p className="px-5 py-4 text-sm text-muted-foreground">{q ? "No staff match that search." : "No staff yet."}</p>}
      </section>

      <section className="glass overflow-hidden" aria-labelledby="hist-h">
        <div className="border-b border-border/60 px-5 py-4"><h2 id="hist-h" className="font-display text-sm text-foreground">Role change history</h2></div>
        {r.history.length ? (
          <ul>
            {r.history.map((h, i) => (
              <li key={`${h.at.toISOString()}-${i}`} className="border-b border-border/60 px-5 py-2.5 text-xs last:border-0">
                <span className="text-foreground">{ACTION[h.action] ?? h.action}{h.role ? `: ${ROLE_LABEL[h.role as keyof typeof ROLE_LABEL] ?? h.role}` : ""}{h.department ? ` (${h.department})` : ""}</span>
                <span className="text-muted-foreground"> · {h.target} · {when(h.at)} · by {h.actor.startsWith("admin:") ? "an Academy Admin" : h.actor}</span>
              </li>
            ))}
          </ul>
        ) : <p className="px-5 py-4 text-sm text-muted-foreground">No role changes recorded yet.</p>}
      </section>
    </div>
  );
}
