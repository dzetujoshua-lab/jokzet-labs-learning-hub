"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setLearnerActiveAction } from "@/app/(admin)/admin/learners/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** Suspend or restore one learner. A written reason is required and is kept in the audit log; the learner's work is never touched. */
export function SuspendControl({ email, suspended }: { email: string; suspended: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  if (!open) return <button type="button" onClick={() => setOpen(true)} className={`text-xs underline-offset-4 hover:underline ${suspended ? "text-destructive" : "text-muted-foreground"}`}>{suspended ? "Suspended: restore" : "Suspend"}</button>;
  return (
    <div className="min-w-[14rem]">
      <label htmlFor={`sr-${email}`} className="mb-1 block text-[11px] text-muted-foreground">{suspended ? "Why restore this account" : "Why suspend this account"}</label>
      <Input id={`sr-${email}`} value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} autoComplete="off" />
      <div className="mt-2 flex gap-2">
        <Button size="sm" variant={suspended ? "default" : "secondary"} disabled={pending} onClick={() => start(async () => {
          const r = await setLearnerActiveAction({ email, active: suspended, reason });
          if (!r.ok) return setError(r.error ?? "That did not work.");
          setOpen(false); setReason(""); setError(""); router.refresh();
        })}>{suspended ? "Restore" : "Suspend"}</Button>
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => { setOpen(false); setError(""); }}>Cancel</Button>
      </div>
      {error ? <p role="alert" className="mt-1 text-xs text-destructive">{error}</p> : null}
    </div>
  );
}
