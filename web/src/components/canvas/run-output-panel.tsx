"use client";

import { useState } from "react";
import { Kicker } from "@/components/brand/kicker";

interface Props {
  vars: Record<string, unknown>;
  title?: string;
}

export function RunOutputPanel({ vars, title = "Run output" }: Props) {
  const entries = Object.entries(vars);

  return (
    <aside className="flex w-80 shrink-0 flex-col border-l border-border bg-surface">
      <div className="border-b border-border p-4">
        <Kicker>{title}</Kicker>
      </div>
      <div className="flex-1 space-y-2 overflow-y-auto p-4">
        {entries.length === 0 ? (
          <p className="text-sm text-fg-muted">This run produced no output.</p>
        ) : (
          entries.map(([key, value]) => (
            <OutputEntry key={key} name={key} value={value} />
          ))
        )}
      </div>
    </aside>
  );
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
