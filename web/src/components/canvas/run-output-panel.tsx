"use client";

import { useState } from "react";
import { isErrorValue } from "./ui";

type Status = "idle" | "running" | "paused" | "done" | "error";

interface Props {
  vars: Record<string, unknown>;
  status?: Status;
  error?: string | null;
}

export function RunOutputPanel({ vars, status = "done", error = null }: Props) {
  const entries = Object.entries(vars).filter(([k]) => !k.startsWith("__"));

  return (
    <div className="space-y-2 p-4">
      {status === "error" && error && (
        <p className="rounded-md border border-err/40 bg-err/10 px-3 py-2 text-xs text-err">
          {error}
        </p>
      )}
      {status === "paused" && (
        <p className="rounded-md border border-run/40 bg-run/10 px-3 py-2 text-xs text-fg">
          Waiting for approval. Open the approve link from the email (or backend log) to resume.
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
  );
}

function OutputEntry({ name, value }: { name: string; value: unknown }) {
  const [open, setOpen] = useState(true);
  const isError = isErrorValue(value);

  return (
    <div
      className={`rounded-md border ${isError ? "border-err/30 bg-err/5" : "border-border bg-bg"}`}
    >
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between px-3 py-2 text-left"
      >
        <span className={`font-mono text-xs ${isError ? "text-err" : "text-accent"}`}>
          {name}
        </span>
        <span className="text-xs text-fg-muted">{open ? "−" : "+"}</span>
      </button>
      {open && (
        <pre
          className={`overflow-x-auto whitespace-pre-wrap break-words border-t px-3 py-2 font-mono text-xs tabular-nums ${
            isError ? "border-err/20 text-err/90" : "border-border text-fg"
          }`}
        >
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
