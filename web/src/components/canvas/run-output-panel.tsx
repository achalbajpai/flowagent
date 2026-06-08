"use client";

import { useState } from "react";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export function ApprovalGate({ runId }: { runId: string | null }) {
  const [pending, setPending] = useState<"approved" | "denied" | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function decide(decision: "approved" | "denied") {
    if (!runId) return;
    setPending(decision);
    try {
      const res = await fetch(`${API_URL}/runs/${runId}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      if (res.ok) setDone(decision);
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="rounded-md border border-accent/40 bg-accent-tint/40 p-3">
      <p className="text-xs font-medium text-fg">Waiting for approval</p>
      {done ? (
        <p className="mt-1 text-xs text-fg-muted">
          {done === "approved" ? "Approved. Resuming…" : "Denied."}
        </p>
      ) : (
        <>
          <p className="mt-1 text-[11px] text-fg-muted">
            Approve to continue the run, or deny to take the false branch.
          </p>
          <div className="mt-2.5 flex gap-2">
            <button
              onClick={() => decide("approved")}
              disabled={!!pending || !runId}
              className="flex-1 rounded-md bg-ok px-3 py-1.5 text-xs font-medium text-bg transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {pending === "approved" ? "Approving…" : "Approve"}
            </button>
            <button
              onClick={() => decide("denied")}
              disabled={!!pending || !runId}
              className="flex-1 rounded-md border border-border px-3 py-1.5 text-xs font-medium text-fg-muted transition-colors hover:border-err/50 hover:text-err disabled:opacity-50"
            >
              {pending === "denied" ? "Denying…" : "Deny"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
