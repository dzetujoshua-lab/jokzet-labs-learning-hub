"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bot, ClipboardCheck, GraduationCap, LayoutDashboard, LogOut, ScrollText, UsersRound, Users } from "lucide-react";
import { can, type Permission, type Role } from "@/lib/auth/permissions";

/**
 * The Administration Centre's navigation. Only pages that exist are listed, so there are no dead links; more entries are added as
 * each module is built. "Review queue" and "Learner view" lead to the existing learner-area pages (the review queue is shared with
 * Assessment Reviewers).
 */
type Item = { to: string; label: string; icon: typeof Users; end?: boolean; permission?: Permission };
const GROUPS: { title: string; items: Item[] }[] = [
  { title: "Administration", items: [
    { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true, permission: "dashboard.view" },
    { to: "/admin/learners", label: "Learners", icon: UsersRound, permission: "learners.view" },
    { to: "/admin/staff", label: "Staff and Roles", icon: Users, permission: "staff.manage" },
    { to: "/admin/curriculum", label: "Curriculum", icon: GraduationCap, permission: "curriculum.view" },
    { to: "/admin/ai", label: "AI Assessment Centre", icon: Bot, permission: "ai.view" },
    { to: "/admin/audit", label: "Audit Log", icon: ScrollText, permission: "audit.view" },
    { to: "/review", label: "Review Queue", icon: ClipboardCheck, permission: "reviews.queue" },
  ] },
  { title: "Quick links", items: [{ to: "/", label: "Learner view", icon: LogOut }] },
];
const isActive = (path: string | null, to: string, end?: boolean) => (path === null ? false : end ? path === to : path === to || path.startsWith(`${to}/`));

/** Only the entries the signed-in role may open are listed (the pages check again on the server). */
export function AdminNav({ role, onNavigate }: { role: Role; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Administration" className="space-y-5">
      {GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => !i.permission || can(role, i.permission)) })).filter((g) => g.items.length).map((g) => (
        <div key={g.title}>
          <p className="px-3 pb-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{g.title}</p>
          <div className="space-y-1">
            {g.items.map(({ to, label, icon: Icon, end }) => {
              const active = isActive(pathname, to, end);
              return (
                <Link
                  key={to} href={to} onClick={onNavigate} aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] transition-colors duration-200 ${active ? "admin-nav-active font-medium" : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground"}`}
                >
                  <Icon className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
                  {label}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}
