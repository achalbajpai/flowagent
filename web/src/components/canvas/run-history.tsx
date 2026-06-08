"use client";

import { useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import { listRuns, type RunSummary } from "@/lib/workflow/actions";

const STATUS_COLOR: Record<string, string> = {
  done: "text-ok",
  error: "text-err",
  running: "text-run",
  paused: "text-run",
};

export function RunHistory({
  workflowId,
  onOpen,
}: {
  workflowId: string;
  onOpen: (runId: string) => void;
}) {
  const [runs, setRuns] = useState<RunSummary[]>([]);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const loading = loadedFor !== workflowId;

  useEffect(() => {
    listRuns(workflowId)
      .then(setRuns)
      .finally(() => setLoadedFor(workflowId));
  }, [workflowId]);

  return (
    <div className="space-y-2 p-4">
      {loading ? (
        <p className="text-sm text-fg-muted">Loading…</p>
      ) : runs.length === 0 ? (
        <p className="text-sm text-fg-muted">
          No runs yet. Hit Run to execute this workflow.
        </p>
      ) : (
        runs.map((run) => <RunRow key={run.id} run={run} onOpen={() => onOpen(run.id)} />)
      )}
    </div>
  );
}

function RunRow({ run, onOpen }: { run: RunSummary; onOpen: () => void }) {
  const when = run.started_at ? new Date(run.started_at).toLocaleString() : "";

  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full items-center justify-between rounded-md border border-border bg-bg px-3 py-2 text-left transition-colors hover:border-border-strong"
    >
      <span className="flex flex-col">
        <span className={`text-xs font-medium ${STATUS_COLOR[run.status] ?? "text-fg-muted"}`}>
          {run.status}
        </span>
        <span className="text-[11px] text-fg-muted">{when}</span>
      </span>
      <span className="flex items-center gap-1.5 text-xs text-fg-muted">
        {run.cost_usd != null ? `$${run.cost_usd.toFixed(4)}` : ""}
        <ChevronRight size={14} />
      </span>
    </button>
  );
}
