"use client";

import { useState, useTransition } from "react";
import { ArrowRight, Check, CheckCircle2, Copy } from "lucide-react";
import { Kicker } from "@/components/brand/kicker";
import { publishWorkflow } from "@/lib/workflow/actions";

type Status = "idle" | "running" | "paused" | "done" | "error";

interface Props {
  vars: Record<string, unknown>;
  status?: Status;
  error?: string | null;
  title?: string;
  workflowId?: string;
  slug?: string;
  initialPublished?: boolean;
}

export function RunOutputPanel({
  vars,
  status = "done",
  error = null,
  title = "Run output",
  workflowId,
  slug,
  initialPublished = false,
}: Props) {
  const entries = Object.entries(vars).filter(([k]) => !k.startsWith("__"));

  return (
    <aside className="flex w-80 shrink-0 flex-col border-l border-border bg-surface">
      <div className="flex items-center justify-between border-b border-border p-4">
        <Kicker>{title}</Kicker>
        <StatusPill status={status} />
      </div>
      <div className="flex-1 space-y-2 overflow-y-auto p-4">
        {status === "done" && workflowId && slug && (
          <PublishCallout
            workflowId={workflowId}
            slug={slug}
            initialPublished={initialPublished}
          />
        )}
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

function isErrorValue(value: unknown): boolean {
  const text =
    typeof value === "string"
      ? value
      : value
        ? JSON.stringify(value)
        : "";
  return /\[error\]|unavailable|circuit open|authentication_error/i.test(text);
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

function PublishCallout({
  workflowId,
  slug,
  initialPublished,
}: {
  workflowId: string;
  slug: string;
  initialPublished: boolean;
}) {
  const [published, setPublished] = useState(initialPublished);
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<string[]>([]);
  const toolName = `run_workflow_${slug.toLowerCase().replace(/[^a-z0-9_]/g, "_")}`;

  function onPublish() {
    setErrors([]);
    startTransition(async () => {
      const result = await publishWorkflow(workflowId);
      if (result.ok) setPublished(true);
      else setErrors(result.errors);
    });
  }

  if (!published) {
    return (
      <div className="rounded-lg border border-border bg-bg p-4">
        <p className="text-sm font-medium text-fg">Ready to publish</p>
        <p className="mt-1 text-xs leading-relaxed text-fg-muted">
          Publishing turns this workflow into a callable tool, a webhook, and a playground.
        </p>
        {errors.length > 0 && <p className="mt-2 text-xs text-err">{errors[0]}</p>}
        <button
          onClick={onPublish}
          disabled={pending}
          className="mt-3 w-full rounded-md bg-accent px-3 py-2 text-sm font-medium text-accent-fg transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {pending ? "Publishing…" : "Publish workflow"}
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-border bg-bg p-4">
      <div className="flex items-center gap-2">
        <CheckCircle2 size={14} className="text-ok" />
        <p className="text-sm font-medium text-fg">Published</p>
      </div>

      <p className="mt-3 text-[11px] font-medium uppercase tracking-wider text-fg-muted">
        MCP tool name
      </p>
      <CopyRow value={toolName} />

      <div className="mt-3 space-y-1.5">
        <UseRow href={`/app/${workflowId}/playground`} label="Open in playground" />
        <UseRow
          label="Trigger on a schedule or webhook"
          hint="Add a Trigger node"
        />
      </div>
    </div>
  );
}

function CopyRow({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => {
        navigator.clipboard.writeText(value);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="mt-1 flex w-full items-center justify-between gap-2 rounded-md border border-border bg-surface px-2.5 py-1.5 text-left transition-colors hover:border-border-strong"
    >
      <span className="truncate font-mono text-xs text-fg">{value}</span>
      {copied ? (
        <Check size={12} className="shrink-0 text-ok" />
      ) : (
        <Copy size={12} className="shrink-0 text-fg-muted" />
      )}
    </button>
  );
}

function UseRow({
  href,
  label,
  hint,
}: {
  href?: string;
  label: string;
  hint?: string;
}) {
  const content = (
    <div className="flex items-center justify-between rounded-md px-2.5 py-1.5 text-xs transition-colors hover:bg-surface">
      <span className="text-fg">{label}</span>
      {hint ? (
        <span className="text-[11px] text-fg-muted">{hint}</span>
      ) : (
        <ArrowRight size={12} className="text-fg-muted" />
      )}
    </div>
  );
  return href ? (
    <a href={href} className="block">
      {content}
    </a>
  ) : (
    content
  );
}
