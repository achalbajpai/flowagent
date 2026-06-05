"use client";

import { useState } from "react";
import { Kicker } from "@/components/brand/kicker";

type Status = "idle" | "running" | "paused" | "done" | "error";

interface Props {
  vars: Record<string, unknown>;
  status?: Status;
  error?: string | null;
  title?: string;
}

export function RunOutputPanel({
  vars,
  status = "done",
  error = null,
  title = "Run output",
}: Props) {
  const entries = Object.entries(vars).filter(([k]) => !k.startsWith("__"));

  return (
    <aside className="flex w-80 shrink-0 flex-col border-l border-border bg-surface">
      <div className="flex items-center justify-between border-b border-border p-4">
        <Kicker>{title}</Kicker>
        <StatusPill status={status} />
      </div>
      <div className="flex-1 space-y-2 overflow-y-auto p-4">
        {status === "error" && error && (
          <p className="rounded-md border border-err/40 bg-err/10 px-3 py-2 text-xs text-err">
            {error}
          </p>
        )}
        {status === "paused" && (
          <p className="rounded-md border border-run/40 bg-run/10 px-3 py-2 text-xs text-fg">
            Waiting for approval. Open the approve link from the email (or backend log) to
            resume.
          </p>
        )}
        {entries.length === 0 ? (
          <p className="text-sm text-fg-muted">
            {status === "running"
              ? "Running… node outputs will appear here."
              : "This run produced no output."}
          </p>
        ) : (
          entries.map(([key, value]) => (
            <OutputEntry key={key} name={key} value={value} />
          ))
        )}
      </div>
    </aside>
  );
}

function StatusPill({ status }: { status: Status }) {
  const map: Record<Status, { label: string; cls: string }> = {
    idle: { label: "idle", cls: "text-fg-muted" },
    running: { label: "running", cls: "text-run" },
    paused: { label: "paused", cls: "text-run" },
    done: { label: "done", cls: "text-ok" },
    error: { label: "failed", cls: "text-err" },
  };
  const { label, cls } = map[status];
  return <span className={`text-xs font-medium ${cls}`}>{label}</span>;
}

function OutputEntry({ name, value }: { name: string; value: unknown }) {
  const [open, setOpen] = useState(true);

  return (
    <div className="rounded-md border border-border bg-bg">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between px-3 py-2 text-left"
      >
        <span className="font-mono text-xs text-accent">{name}</span>
        <span className="text-xs text-fg-muted">{open ? "−" : "+"}</span>
      </button>
      {open && (
        <pre className="overflow-x-auto whitespace-pre-wrap break-words border-t border-border px-3 py-2 font-mono text-xs tabular-nums text-fg">
          {format(value)}
        </pre>
      )}
    </div>
  );
}

function format(value: unknown): string {
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}
