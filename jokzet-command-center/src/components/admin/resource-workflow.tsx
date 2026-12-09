"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { declineResourceAction, proposeResourceAction, publishResourceAction, reviewResourceAction, submitResourceAction, withdrawResourceAction } from "@/app/(admin)/admin/curriculum/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { WorkflowRow } from "@/lib/resources/workflow";

const FIELD = "h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm";
const STATUS_LABEL: Record<string, string> = {
  DRAFT: "Draft", PENDING_REVIEW: "Submitted for review", RECOMMENDED: "Recommended, waiting for an Academy Admin", APPROVED: "Approved and published", REJECTED: "Rejected", ARCHIVED: "Withdrawn",
};
const STATUS_TONE: Record<string, string> = {
  APPROVED: "text-[hsl(var(--admin-teal))]", RECOMMENDED: "text-[hsl(var(--admin-cyan))]", PENDING_REVIEW: "text-[hsl(var(--admin-amber))]", REJECTED: "text-destructive", ARCHIVED: "text-muted-foreground", DRAFT: "text-muted-foreground",
};
const day = (d: Date | string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Accra" });

type Ability = { write: boolean; publish: boolean; userId: string; isAdmin: boolean };

/** Propose a new resource for one lesson. It starts as a draft that nobody but the staff can see. */
export function ProposeForm({ lessons }: { lessons: { code: string; title: string }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [v, setV] = useState({ url: "", title: "", kind: "VIDEO", durationMinutes: "", lesson: lessons[0]?.code ?? "", role: "SUPPLEMENTARY" });
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV((p) => ({ ...p, [k]: e.target.value }));
  return (
    <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => {
      e.preventDefault();
      start(async () => {
        const r = await proposeResourceAction({ ...v, durationMinutes: v.durationMinutes || undefined });
        setMsg({ ok: r.ok, text: r.ok ? "Saved as a draft. Submit it for review when it is ready." : (r.error ?? "Could not save.") });
        if (r.ok) { setV((p) => ({ ...p, url: "", title: "", durationMinutes: "" })); router.refresh(); }
      });
    }}>
      <div className="sm:col-span-2"><label htmlFor="pr-url" className="mb-1 block text-[11px] text-muted-foreground">Link (https, on an approved host)</label><Input id="pr-url" required value={v.url} onChange={set("url")} autoComplete="off" /></div>
      <div className="sm:col-span-2"><label htmlFor="pr-title" className="mb-1 block text-[11px] text-muted-foreground">Title (as the page or video shows it)</label><Input id="pr-title" required minLength={5} maxLength={200} value={v.title} onChange={set("title")} autoComplete="off" /></div>
      <div><label htmlFor="pr-kind" className="mb-1 block text-[11px] text-muted-foreground">Type</label>
        <select id="pr-kind" className={FIELD} value={v.kind} onChange={set("kind")}><option value="VIDEO">Video (YouTube)</option><option value="PLAYLIST">Playlist (YouTube)</option><option value="DOCUMENTATION">Documentation page</option><option value="INTERACTIVE">Interactive</option></select></div>
      <div><label htmlFor="pr-dur" className="mb-1 block text-[11px] text-muted-foreground">Length in minutes (if known)</label><Input id="pr-dur" type="number" min={1} max={600} value={v.durationMinutes} onChange={set("durationMinutes")} /></div>
      <div><label htmlFor="pr-lesson" className="mb-1 block text-[11px] text-muted-foreground">Lesson</label>
        <select id="pr-lesson" className={FIELD} value={v.lesson} onChange={set("lesson")}>{lessons.map((l) => <option key={l.code} value={l.code}>{l.code} · {l.title}</option>)}</select></div>
      <div><label htmlFor="pr-role" className="mb-1 block text-[11px] text-muted-foreground">Use as</label>
        <select id="pr-role" className={FIELD} value={v.role} onChange={set("role")}><option value="SUPPLEMENTARY">Optional material</option><option value="PRIMARY">Main resource (only if the lesson has none)</option></select></div>
      <div className="sm:col-span-2 flex flex-wrap items-center gap-3"><Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save as draft"}</Button>
        {msg ? <p role={msg.ok ? "status" : "alert"} className={`text-sm ${msg.ok ? "text-[hsl(var(--admin-teal))]" : "text-destructive"}`}>{msg.text}</p> : null}</div>
    </form>
  );
}

/** The next step for one resource, shown only when this person's role allows it. */
function Step({ row, can }: { row: WorkflowRow; can: Ability }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) => start(async () => {
    const r = await fn();
    if (!r.ok) return setError(r.error ?? "That did not work.");
    setError(""); setNote(""); router.refresh();
  });
  const noteBox = (label: string, required: boolean) => (
    <div className="mt-2"><label className="mb-1 block text-[11px] text-muted-foreground" htmlFor={`n-${row.id}`}>{label}{required ? " (required)" : ""}</label>
      <Input id={`n-${row.id}`} value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} autoComplete="off" /></div>
  );
  let body: React.ReactNode = null;
  if (row.status === "DRAFT" && can.write && (row.createdById === can.userId || can.isAdmin)) body = <Button size="sm" disabled={pending} onClick={() => run(() => submitResourceAction(row.id))}>Submit for review</Button>;
  if (row.status === "PENDING_REVIEW" && can.write) body = (
    <div>{noteBox("Your review note", false)}
      <div className="mt-2 flex flex-wrap gap-2">
        <Button size="sm" disabled={pending} onClick={() => run(() => reviewResourceAction(row.id, { decision: "APPROVED", note }))}>Recommend</Button>
        <Button size="sm" variant="secondary" disabled={pending} onClick={() => run(() => reviewResourceAction(row.id, { decision: "CHANGES_REQUESTED", note }))}>Request changes</Button>
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => reviewResourceAction(row.id, { decision: "REJECTED", note }))}>Reject</Button>
      </div></div>
  );
  if (row.status === "RECOMMENDED" && can.publish) body = (
    <div>{noteBox("Note for the record", row.createdById === can.userId)}
      <div className="mt-2 flex flex-wrap gap-2">
        <Button size="sm" disabled={pending} onClick={() => run(() => publishResourceAction(row.id, { note }))}>Approve and publish</Button>
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => declineResourceAction(row.id, { note }))}>Decline</Button>
      </div></div>
  );
  if (row.status === "APPROVED" && can.publish) body = (
    <div>{noteBox("Why withdraw it", true)}
      <div className="mt-2"><Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => withdrawResourceAction(row.id, { note }))}>Withdraw from learners</Button></div></div>
  );
  if (!body && !error) return null;
  return <div className="mt-3 border-t border-border/60 pt-3">{body}{error ? <p role="alert" className="mt-2 text-xs text-destructive">{error}</p> : null}</div>;
}

/** The workflow board: every resource with where it stands, who reviewed it, and the next step this person may take. */
export function WorkflowBoard({ rows, can }: { rows: WorkflowRow[]; can: Ability }) {
  if (!rows.length) return <p className="px-5 py-4 text-sm text-muted-foreground">No resources yet.</p>;
  return (
    <ul>
      {rows.map((r) => (
        <li key={r.id} className="border-b border-border/60 px-5 py-3.5 last:border-0">
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <span className="min-w-0 flex-1 text-sm text-foreground">{r.title}</span>
            <span className={`font-mono text-[10px] uppercase tracking-[0.12em] ${STATUS_TONE[r.status] ?? "text-foreground"}`}>{STATUS_LABEL[r.status] ?? r.status}</span>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {r.kind.toLowerCase()} · {r.provider} · {r.lessons.map((l) => `${l.code}${l.role === "PRIMARY" ? " (main)" : ""}`).join(", ") || "no lesson"}
            {r.createdBy ? ` · proposed by ${r.createdBy}` : r.fromCatalogueFile ? " · from the reviewed catalogue file" : ""}
            {r.approvedBy ? ` · approved by ${r.approvedBy}${r.approvedAt ? `, ${day(r.approvedAt)}` : ""}` : ""}
          </p>
          {r.reviews.length ? (
            <ul className="mt-1.5 space-y-0.5 text-[11px] text-muted-foreground">
              {r.reviews.slice(0, 3).map((v, i) => <li key={i}>{v.reviewer}: {v.decision.toLowerCase().replace("_", " ")}{v.note ? ` — ${v.note}` : ""} ({day(v.at)})</li>)}
            </ul>
          ) : null}
          <Step row={r} can={can} />
        </li>
      ))}
    </ul>
  );
}
