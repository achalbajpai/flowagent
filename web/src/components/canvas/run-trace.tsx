"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { Hourglass, Play, RotateCw, type LucideIcon } from "lucide-react";
import { getRunTrace, type RunTraceData } from "@/lib/workflow/run-trace";
import { NODE_SPECS } from "@/lib/workflow/registry";
import { cn } from "@/lib/utils";
import { ApprovalGate } from "./run-output-panel";
import { Field, SectionLabel, StatusBadge, type RunPhase } from "./ui";
import {
  buildTrace,
  formatCost,
  formatDuration,
  formatTick,
  formatTokens,
  isTerminal,
  ticks,
  type Span,
  type SpanStatus,
  type Trace,
} from "./trace-spans";

const WS_URL = process.env.NEXT_PUBLIC_WS_URL ?? "ws://localhost:8000";

const STATUS_WORD: Record<SpanStatus, string> = {
  running: "running",
  waiting: "waiting",
  done: "done",
  warning: "warning",
  error: "failed",
  approved: "approved",
  denied: "denied",
};

const STATUS_TEXT: Record<SpanStatus, string> = {
  running: "text-run",
  waiting: "text-accent",
  done: "text-ok",
  warning: "text-accent",
  error: "text-err",
  approved: "text-ok",
  denied: "text-fg-muted",
};

const BAR: Record<SpanStatus, string> = {
  running: "bg-run animate-pulse motion-reduce:animate-none",
  waiting: "animate-pulse motion-reduce:animate-none",
  done: "bg-ok",
  warning: "bg-accent",
  error: "bg-err",
  approved: "",
  denied: "",
};

const HATCH: Partial<Record<SpanStatus, string>> = {
  waiting: "var(--color-accent)",
  approved: "var(--color-ok)",
  denied: "var(--color-fg-muted)",
};

const PHASE: Record<SpanStatus, RunPhase> = {
  running: "running",
  waiting: "paused",
  done: "done",
  warning: "warning",
  error: "error",
  approved: "done",
  denied: "done",
};

interface Loaded {
  key: string;
  data: RunTraceData | null;
  skew: number;
}

function isPing(raw: unknown): boolean {
  if (typeof raw !== "string") return false;
  try {
    const message: unknown = JSON.parse(raw);
    return (
      typeof message === "object" && message !== null && "type" in message && message.type === "ping"
    );
  } catch {
    return false;
  }
}

function useRunTrace(workflowId: string, runId: string | null): Loaded | null {
  const key = `${workflowId}:${runId ?? ""}`;
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const issued = useRef(0);
  const applied = useRef(0);

  const load = useCallback(async () => {
    const ticket = ++issued.current;
    const data = await getRunTrace({ workflowId, runId }).catch(() => undefined);
    if (data === undefined || ticket < applied.current) return;
    applied.current = ticket;
    setLoaded({ key, data, skew: data ? data.now - Date.now() : 0 });
  }, [workflowId, runId, key]);

  useEffect(() => {
    void load();
  }, [load]);

  const current = loaded?.key === key ? loaded.data : null;
  const liveRunId = current && !isTerminal(current.run.status) ? current.run.id : null;

  useEffect(() => {
    if (!liveRunId) return;
    let socket: WebSocket | null = null;
    let refresh: ReturnType<typeof setTimeout> | undefined;
    let reconnect: ReturnType<typeof setTimeout> | undefined;
    let closed = false;
    const connect = () => {
      socket = new WebSocket(`${WS_URL}/ws/runs/${liveRunId}`);
      socket.onmessage = (message) => {
        if (isPing(message.data)) return;
        clearTimeout(refresh);
        refresh = setTimeout(() => void load(), 150);
      };
      socket.onclose = () => {
        if (!closed) reconnect = setTimeout(connect, 2000);
      };
    };
    connect();
    return () => {
      closed = true;
      clearTimeout(refresh);
      clearTimeout(reconnect);
      socket?.close();
    };
  }, [liveRunId, load]);

  return loaded;
}

function useClock(active: boolean): number {
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(timer);
  }, [active]);
  return now;
}

export function RunTrace({
  workflowId,
  runId,
  onSelectNode,
}: {
  workflowId: string;
  runId: string | null;
  onSelectNode: (nodeId: string | null) => void;
}) {
  const loaded = useRunTrace(workflowId, runId);
  const live = loaded?.data ? !isTerminal(loaded.data.run.status) : false;
  const clock = useClock(live);
  const [selection, setSelection] = useState<{ runId: string; key: string } | null>(null);

  if (!loaded) {
    return <p className="p-4 text-sm text-fg-muted">Loading…</p>;
  }
  if (!loaded.data) {
    return (
      <p className="p-4 text-sm text-fg-muted">
        No runs yet. Hit Run to watch every step&apos;s timing, tokens and output here.
      </p>
    );
  }

  const { run, now } = loaded.data;
  const trace = buildTrace(loaded.data, Math.max(clock + loaded.skew, now));
  const selectedKey = selection?.runId === run.id ? selection.key : trace.root.key;
  const selected = trace.rows.find((span) => span.key === selectedKey) ?? trace.root;

  const select = (span: Span) => {
    setSelection({ runId: run.id, key: span.key });
    onSelectNode(span.kind === "run" ? null : span.nodeId);
  };

  return (
    <div>
      <TraceSummary trace={trace} startedAt={run.startedAt} now={now} />
      {run.status === "paused" && (
        <div className="px-4 pt-4">
          <ApprovalGate key={run.id} runId={run.id} />
        </div>
      )}
      <Timeline trace={trace} selectedKey={selected.key} onSelect={select} />
      <SpanDetail span={selected} total={trace.total} />
    </div>
  );
}

function formatStart(startedAt: number, now: number): string {
  const date = new Date(startedAt);
  return date.toDateString() === new Date(now).toDateString()
    ? date.toLocaleTimeString()
    : date.toLocaleString();
}

function TraceSummary({ trace, startedAt, now }: { trace: Trace; startedAt: number; now: number }) {
  return (
    <div className="space-y-3 border-b border-border p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-xs text-fg-muted">Started {formatStart(startedAt, now)}</span>
        <StatusBadge phase={PHASE[trace.root.status]} />
      </div>
      <dl className="grid grid-cols-3 divide-x divide-border rounded-md border border-border bg-bg">
        <Stat label="Duration" value={formatDuration(trace.root.duration ?? trace.total)} />
        <Stat label="Tokens" value={trace.usage ? formatTokens(trace.usage.tokens) : "—"} />
        <Stat label="Cost" value={trace.usage ? formatCost(trace.usage.costUsd) : "—"} />
      </dl>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 px-3 py-2">
      <dt>
        <SectionLabel>{label}</SectionLabel>
      </dt>
      <dd className="mt-0.5 truncate text-sm font-medium tabular-nums text-fg">{value}</dd>
    </div>
  );
}

function tickShift(fraction: number): string {
  if (fraction === 0) return "none";
  return fraction > 0.85 ? "translateX(-100%)" : "translateX(-50%)";
}

function Timeline({
  trace,
  selectedKey,
  onSelect,
}: {
  trace: Trace;
  selectedKey: string;
  onSelect: (span: Span) => void;
}) {
  return (
    <div className="px-2 pt-4 pb-2">
      <div className="px-2">
        <SectionLabel>Timeline</SectionLabel>
      </div>
      <div className="relative mt-2 mr-2 ml-10 h-4">
        {ticks(trace.total).map((mark) => (
          <span
            key={mark}
            className="absolute top-0 text-[0.6875rem] leading-4 tabular-nums text-fg-muted"
            style={{
              left: `${(mark / trace.total) * 100}%`,
              transform: tickShift(mark / trace.total),
            }}
          >
            {formatTick(mark)}
          </span>
        ))}
      </div>
      <div className="mt-1 space-y-0.5">
        {trace.rows.map((span) => (
          <SpanRow
            key={span.key}
            span={span}
            total={trace.total}
            selected={span.key === selectedKey}
            onSelect={onSelect}
          />
        ))}
      </div>
    </div>
  );
}

const KIND_ICON: Record<Exclude<Span["kind"], "node">, LucideIcon> = {
  run: Play,
  attempt: RotateCw,
  wait: Hourglass,
};

function labelOf(span: Span): string {
  switch (span.kind) {
    case "run":
      return "Run";
    case "node":
      return NODE_SPECS[span.nodeType].label;
    case "attempt":
      return `Attempt ${span.attempt}`;
    case "wait":
      return "Approval wait";
  }
}

function spanDuration(span: Span, total: number): number {
  return span.duration ?? Math.max(total - span.start, 0);
}

interface Segment {
  key: string;
  start: number;
  duration: number;
  status: SpanStatus;
}

function segmentsOf(span: Span, total: number): Segment[] {
  const duration = spanDuration(span, total);
  if (span.kind !== "node" || !span.wait) {
    return [{ key: "bar", start: span.start, duration, status: span.status }];
  }
  const wait = span.wait;
  const waited = spanDuration(wait, total);
  const resumed = wait.start + waited;
  const segments: Segment[] = [
    { key: "before", start: span.start, duration: wait.start - span.start, status: span.status },
    { key: "wait", start: wait.start, duration: waited, status: wait.status },
  ];
  if (wait.duration !== null) {
    segments.push({
      key: "after",
      start: resumed,
      duration: span.start + duration - resumed,
      status: span.status,
    });
  }
  return segments;
}

function barStyle(segment: Segment, total: number, solo: boolean): React.CSSProperties {
  const left = Math.min(segment.start / total, 1) * 100;
  const width = Math.min(Math.max(segment.duration, 0) / total, 1) * 100;
  const hatch = HATCH[segment.status];
  return {
    left: `${left}%`,
    width: `${width}%`,
    minWidth: solo ? "0.25rem" : undefined,
    backgroundImage: hatch
      ? `repeating-linear-gradient(-45deg, ${hatch} 0 0.25rem, color-mix(in oklch, ${hatch} 35%, transparent) 0.25rem 0.5rem)`
      : undefined,
  };
}

function RowMeta({ span }: { span: Span }) {
  if (span.kind === "node" && span.usage) {
    return (
      <span className="shrink-0 text-xs tabular-nums text-fg-muted">
        {formatTokens(span.usage.tokens)} tok · {formatCost(span.usage.costUsd)}
      </span>
    );
  }
  if (span.kind === "attempt" || span.kind === "wait") {
    return (
      <span className={cn("shrink-0 text-xs", STATUS_TEXT[span.status])}>
        {STATUS_WORD[span.status]}
      </span>
    );
  }
  return null;
}

function SpanRow({
  span,
  total,
  selected,
  onSelect,
}: {
  span: Span;
  total: number;
  selected: boolean;
  onSelect: (span: Span) => void;
}) {
  const Icon = span.kind === "node" ? NODE_SPECS[span.nodeType].icon : KIND_ICON[span.kind];
  const child = span.kind === "attempt" || span.kind === "wait";
  const duration = spanDuration(span, total);
  const segments = segmentsOf(span, total);

  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={() => onSelect(span)}
      title={`Started +${formatDuration(span.start)} · took ${formatDuration(duration)}`}
      className={cn(
        "block w-full rounded-md px-2 py-1.5 text-left transition-colors",
        selected ? "bg-accent-tint" : "hover:bg-surface-2",
      )}
    >
      <span className={cn("flex items-center gap-2", child && "pl-3")}>
        {child ? (
          <span className="flex h-6 w-6 shrink-0 items-center justify-center text-fg-muted">
            <Icon size={12} />
          </span>
        ) : (
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-accent-tint text-accent">
            <Icon size={14} />
          </span>
        )}
        <span
          className={cn(
            "min-w-0 flex-1 truncate",
            child
              ? "text-xs text-fg-muted"
              : cn("text-[0.8125rem] font-medium", span.status === "error" ? "text-err" : "text-fg"),
          )}
        >
          {labelOf(span)}
          {span.kind === "run" && span.input && (
            <span className="font-normal text-fg-muted"> · {span.input}</span>
          )}
        </span>
        <RowMeta span={span} />
        <span className="shrink-0 text-xs tabular-nums text-fg-muted">
          {formatDuration(duration)}
        </span>
      </span>
      <span className="relative mt-1 ml-8 block h-1.5 overflow-hidden rounded-full bg-border/60">
        {segments.map((segment) => (
          <span
            key={segment.key}
            className={cn(
              "absolute inset-y-0 rounded-full",
              BAR[segment.status],
              span.kind === "run" && "opacity-50",
            )}
            style={barStyle(segment, total, segments.length === 1)}
          />
        ))}
      </span>
    </button>
  );
}

function pretty(value: unknown): string {
  if (typeof value === "string") {
    const text = value.trim();
    if (!text.startsWith("{") && !text.startsWith("[")) return value;
    try {
      const parsed: unknown = JSON.parse(text);
      return JSON.stringify(parsed, null, 2);
    } catch {
      return value;
    }
  }
  return JSON.stringify(value, null, 2) ?? String(value);
}

function factsOf(span: Span, duration: number): [string, string][] {
  if (span.kind === "run") return [];
  const facts: [string, string][] = [
    ["Started", `+${formatDuration(span.start)}`],
    [span.kind === "wait" ? "Waited" : "Duration", formatDuration(duration)],
  ];
  if (span.kind === "attempt" && span.retryDelayMs !== null) {
    facts.push(["Retried after", formatDuration(span.retryDelayMs)]);
  }
  if (span.kind === "node") {
    if (span.attempts > 1) facts.push(["Attempts", String(span.attempts)]);
    if (span.branch) facts.push(["Branch", span.branch]);
    if (span.usage) {
      if (span.usage.model) facts.push(["Model", span.usage.model]);
      facts.push([
        "Tokens",
        `${formatTokens(span.usage.promptTokens)} in · ${formatTokens(span.usage.completionTokens)} out`,
      ]);
      facts.push(["Cost", formatCost(span.usage.costUsd, 6)]);
    }
  }
  return facts;
}

function inputsOf(span: Span): [string, string][] {
  switch (span.kind) {
    case "run":
      return span.input ? [["input", span.input]] : [];
    case "wait":
      return span.message ? [["Message", span.message]] : [];
    case "attempt":
      return [];
    case "node": {
      const fields = NODE_SPECS[span.nodeType].fields;
      const known = fields.flatMap(({ key, label }): [string, string][] =>
        span.input[key] ? [[label, span.input[key]]] : [],
      );
      const extra = Object.entries(span.input).filter(
        ([key, value]) => value && !fields.some((field) => field.key === key),
      );
      return [...known, ...extra];
    }
  }
}

function outputsOf(span: Span): [string, string][] {
  if (span.kind !== "run" && span.kind !== "node") return [];
  return Object.entries(span.output).map(([key, value]) => [key, pretty(value)]);
}

function Values({ label, values }: { label: string; values: [string, string][] }) {
  return (
    <section className="space-y-2 [&_pre]:max-h-60 [&_pre]:overflow-y-auto">
      <SectionLabel>{label}</SectionLabel>
      {values.map(([name, value]) => (
        <Field key={name} name={name} value={value} />
      ))}
    </section>
  );
}

function ErrorBlock({ error }: { error: string }) {
  const lines = error.trim().split("\n");
  const headline = lines.at(-1)?.trim() ?? error;
  const stack = lines.slice(0, -1).join("\n");
  return (
    <div className="rounded-md border border-err/40 bg-err/10 px-3 py-2 text-xs text-err">
      <p className="break-words font-medium">{headline}</p>
      {stack && (
        <details className="mt-1.5">
          <summary className="cursor-pointer text-err/80 hover:text-err">Traceback</summary>
          <pre className="mt-1.5 max-h-60 overflow-y-auto whitespace-pre-wrap break-words font-mono text-[0.6875rem] text-err/80">
            {stack}
          </pre>
        </details>
      )}
    </div>
  );
}

function SpanDetail({ span, total }: { span: Span; total: number }) {
  const Icon = span.kind === "node" ? NODE_SPECS[span.nodeType].icon : KIND_ICON[span.kind];
  const facts = factsOf(span, spanDuration(span, total));
  const inputs = inputsOf(span);
  const outputs = outputsOf(span);
  const error = span.kind === "wait" ? null : span.error;
  const title =
    span.kind === "attempt"
      ? `${NODE_SPECS[span.nodeType].label} · attempt ${span.attempt}`
      : labelOf(span);

  return (
    <div className="space-y-4 border-t border-border p-4">
      <div className="flex items-center gap-2">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-accent-tint text-accent">
          <Icon size={14} />
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-fg">{title}</span>
        {span.kind !== "run" && (
          <span className={cn("shrink-0 text-[0.6875rem] font-medium", STATUS_TEXT[span.status])}>
            {STATUS_WORD[span.status]}
          </span>
        )}
      </div>
      {facts.length > 0 && (
        <dl className="grid grid-cols-[6rem_1fr] gap-x-3 gap-y-1.5 text-xs">
          {facts.map(([term, value]) => (
            <Fragment key={term}>
              <dt className="text-fg-muted">{term}</dt>
              <dd className="min-w-0 truncate tabular-nums text-fg">{value}</dd>
            </Fragment>
          ))}
        </dl>
      )}
      {error && <ErrorBlock error={error} />}
      {inputs.length > 0 && <Values label="Input" values={inputs} />}
      {outputs.length > 0 && <Values label="Output" values={outputs} />}
    </div>
  );
}
