import type { Metadata } from "next";
import Link from "next/link";
import { AUDIT_PAGE_SIZE, listAudit } from "@/lib/admin/audit-log";
import { requirePermission } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Administration Centre · Audit log" };

const when = (d: Date) => d.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Accra" });
const nice = (s: string) => s.toLowerCase().replace(/_/g, " ");
const FIELD = "h-9 rounded-md border border-input bg-transparent px-3 text-sm";
const short = (v: unknown) => (v === null || v === undefined ? "" : JSON.stringify(v).slice(0, 160));

export default async function AuditPage({ searchParams }: PageProps<"/admin/audit">) {
  const user = await requirePermission("audit.view");
  const sp = await searchParams;
  const pick = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const res = await listAudit(user.id, { action: pick(sp.action) || undefined, type: pick(sp.type) || undefined, q: pick(sp.q), page: pick(sp.page) });
  if (!res.ok) return null;
  const d = res.data;
  const link = (page: number) => {
    const p = new URLSearchParams();
    if (d.query.action) p.set("action", d.query.action);
    if (d.query.type) p.set("type", d.query.type);
    if (d.query.q) p.set("q", d.query.q);
    if (page > 1) p.set("page", String(page));
    const qs = p.toString();
    return `/admin/audit${qs ? `?${qs}` : ""}`;
  };
  return (
    <div className="space-y-5">
      <header>
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[hsl(var(--admin-cyan))]">Administration Centre</p>
        <h1 className="mt-2 font-display text-[28px] font-semibold tracking-tight text-foreground">Audit log</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Who did what, to what, when and why. Role changes, resource decisions, account suspensions, AI re-runs and provider and link checks are recorded here. The log can only grow: it cannot be edited or deleted. It never holds passwords, keys, session tokens or learner evidence.</p>
      </header>

      <form method="get" className="glass flex flex-wrap items-end gap-3 p-4">
        <div>
          <label htmlFor="a-action" className="mb-1 block text-[11px] text-muted-foreground">Action</label>
          <select id="a-action" name="action" defaultValue={d.query.action} className={FIELD}><option value="">Any</option>{d.actions.map((a) => <option key={a} value={a}>{nice(a)}</option>)}</select>
        </div>
        <div>
          <label htmlFor="a-type" className="mb-1 block text-[11px] text-muted-foreground">About</label>
          <select id="a-type" name="type" defaultValue={d.query.type} className={FIELD}><option value="">Anything</option>{d.types.map((t) => <option key={t} value={t}>{nice(t)}</option>)}</select>
        </div>
        <div className="min-w-[12rem] flex-1">
          <label htmlFor="a-q" className="mb-1 block text-[11px] text-muted-foreground">Who, what or why</label>
          <input id="a-q" name="q" type="search" maxLength={80} defaultValue={d.query.q} autoComplete="off" className={`${FIELD} w-full`} />
        </div>
        <button type="submit" className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground">Apply</button>
      </form>

      <section className="glass overflow-hidden" aria-labelledby="log-h">
        <div className="border-b border-border/60 px-5 py-4"><h2 id="log-h" className="font-display text-sm text-foreground">{d.total} entr{d.total === 1 ? "y" : "ies"}</h2></div>
        {d.rows.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-xs">
              <thead><tr className="text-muted-foreground"><th className="px-5 py-2 font-normal">When</th><th className="px-3 py-2 font-normal">Who</th><th className="px-3 py-2 font-normal">Action</th><th className="px-3 py-2 font-normal">About</th><th className="px-5 py-2 font-normal">Reason and change</th></tr></thead>
              <tbody>
                {d.rows.map((r) => (
                  <tr key={r.id} className="border-t border-border/60 align-top">
                    <td className="whitespace-nowrap px-5 py-2.5 text-muted-foreground">{when(r.at)}</td>
                    <td className="px-3 py-2.5 text-foreground">{r.actor}</td>
                    <td className="px-3 py-2.5 text-[hsl(var(--admin-cyan))]">{nice(r.action)}</td>
                    <td className="px-3 py-2.5 text-foreground">{r.target ?? "·"}<span className="block text-[11px] text-muted-foreground">{nice(r.targetType)}</span></td>
                    <td className="px-5 py-2.5 text-muted-foreground">{r.reason ? <span className="block text-foreground">{r.reason}</span> : null}{r.before ? <span className="block">before {short(r.before)}</span> : null}{r.after ? <span className="block">after {short(r.after)}</span> : null}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="px-5 py-4 text-sm text-muted-foreground">Nothing has been recorded yet.</p>}
        {d.pages > 1 ? (
          <nav aria-label="Pages" className="flex items-center justify-between border-t border-border/60 px-5 py-3 text-xs">
            <span className="text-muted-foreground">Page {d.page} of {d.pages} · {AUDIT_PAGE_SIZE} per page</span>
            <span className="flex gap-3">
              {d.page > 1 ? <Link className="text-[hsl(var(--admin-cyan))] hover:underline" href={link(d.page - 1)}>Newer</Link> : null}
              {d.page < d.pages ? <Link className="text-[hsl(var(--admin-cyan))] hover:underline" href={link(d.page + 1)}>Older</Link> : null}
            </span>
          </nav>
        ) : null}
      </section>
    </div>
  );
}
