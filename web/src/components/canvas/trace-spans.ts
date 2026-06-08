import type { NodeType } from "@/lib/workflow/types";
import type { RunTraceData } from "@/lib/workflow/run-trace";

export type SpanStatus =
  | "running"
  | "waiting"
  | "done"
  | "warning"
  | "error"
  | "approved"
  | "denied";

export interface Usage {
  model: string | null;
  promptTokens: number;
  completionTokens: number;
  tokens: number;
  costUsd: number;
}

interface Timing {
  key: string;
  status: SpanStatus;
  start: number;
  duration: number | null;
}

export type RunSpan = Timing & {
  kind: "run";
  input: string;
  output: Record<string, unknown>;
  error: string | null;
};

export type NodeSpan = Timing & {
  kind: "node";
  nodeId: string;
  nodeType: NodeType;
  input: Record<string, string>;
  output: Record<string, unknown>;
  error: string | null;
  usage: Usage | null;
  branch: string | null;
  attempts: number;
  wait: WaitSpan | null;
};

export type AttemptSpan = Timing & {
  kind: "attempt";
  nodeId: string;
  nodeType: NodeType;
  attempt: number;
  error: string | null;
  retryDelayMs: number | null;
};

export type WaitSpan = Timing & {
  kind: "wait";
  nodeId: string;
  message: string | null;
};

export type Span = RunSpan | NodeSpan | AttemptSpan | WaitSpan;

export interface Trace {
  root: RunSpan;
  rows: Span[];
  total: number;
  live: boolean;
  usage: { tokens: number; costUsd: number } | null;
}

interface Wait {
  start: number;
  end: number | null;
  decision: "approved" | "denied" | null;
  message: string | null;
}

interface Building {
  key: string;
  nodeId: string;
  nodeType: NodeType;
  status: SpanStatus;
  start: number;
  end: number | null;
  input: Record<string, string>;
  output: Record<string, unknown>;
  error: string | null;
  usage: Usage | null;
  branch: string | null;
  retries: { at: number; error: string; delayMs: number }[];
  wait: Wait | null;
}

export function isTerminal(status: RunTraceData["run"]["status"]): boolean {
  return status === "done" || status === "error";
}

function findLast<T>(items: Iterable<T>, test: (item: T) => boolean): T | undefined {
  let found: T | undefined;
  for (const item of items) if (test(item)) found = item;
  return found;
}

function visible(vars: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(vars).filter(([key]) => !key.startsWith("__")));
}

export function buildTrace(data: RunTraceData, now: number): Trace {
  const t0 = data.run.startedAt;
  const terminal = isTerminal(data.run.status);
  const lastAt = data.events.reduce((max, e) => Math.max(max, e.at), t0);
  const endAt = terminal ? Math.max(data.run.finishedAt ?? lastAt, lastAt) : Math.max(now, lastAt);
  const total = Math.max(endAt - t0, 1);

  const spans: Building[] = [];
  const open = new Map<string, Building>();
  const latest = new Map<string, Building>();

  for (const event of data.events) {
    const at = event.at - t0;
    switch (event.kind) {
      case "start": {
        const current = open.get(event.nodeId);
        if (current?.wait) {
          current.wait.end ??= at;
          current.status = "running";
          break;
        }
        if (current) {
          current.end = at;
          current.status = "error";
          current.error = "Did not finish.";
        }
        const span: Building = {
          key: `${event.nodeId}@${at}`,
          nodeId: event.nodeId,
          nodeType: event.nodeType,
          status: "running",
          start: at,
          end: null,
          input: event.input,
          output: {},
          error: null,
          usage: null,
          branch: null,
          retries: [],
          wait: null,
        };
        spans.push(span);
        open.set(event.nodeId, span);
        latest.set(event.nodeId, span);
        break;
      }
      case "finish": {
        const span = open.get(event.nodeId);
        if (!span) break;
        span.end = at;
        span.status = event.degraded ? "warning" : "done";
        span.output = event.output;
        span.branch = event.branch;
        open.delete(event.nodeId);
        break;
      }
      case "error": {
        const span = open.get(event.nodeId);
        if (!span) break;
        span.end = at;
        span.status = "error";
        span.error = event.error;
        open.delete(event.nodeId);
        break;
      }
      case "usage": {
        const span =
          latest.get(event.nodeId) ??
          findLast(open.values(), (s) => s.nodeType === "llm") ??
          findLast(spans, (s) => s.nodeType === "llm");
        if (!span) break;
        const prev = span.usage;
        span.usage = {
          model: event.model ?? prev?.model ?? null,
          promptTokens: (prev?.promptTokens ?? 0) + event.promptTokens,
          completionTokens: (prev?.completionTokens ?? 0) + event.completionTokens,
          tokens: (prev?.tokens ?? 0) + event.tokens,
          costUsd: (prev?.costUsd ?? 0) + event.costUsd,
        };
        break;
      }
      case "retry": {
        open.get(event.nodeId)?.retries.push({ at, error: event.error, delayMs: event.delayMs });
        break;
      }
      case "interrupt": {
        const span =
          findLast(open.values(), (s) => s.nodeType === "approve") ??
          findLast(open.values(), () => true);
        if (!span) break;
        span.status = "waiting";
        span.wait = { start: at, end: null, decision: null, message: event.message };
        break;
      }
      case "decision": {
        const span = findLast(spans, (s) => s.wait !== null && s.wait.end === null);
        if (!span?.wait) break;
        span.wait.end = at;
        span.wait.decision = event.decision;
        break;
      }
      default: {
        const _exhaustive: never = event;
        return _exhaustive;
      }
    }
  }

  if (terminal) {
    const closedStatus: SpanStatus = data.run.status === "error" ? "error" : "done";
    for (const span of open.values()) {
      span.end = total;
      if (span.status === "running" || span.status === "waiting") span.status = closedStatus;
      if (span.wait && span.wait.end === null) span.wait.end = total;
    }
  }

  const finalVars = data.run.output;
  const withFinal = (vars: Record<string, unknown>) =>
    Object.fromEntries(
      Object.entries(vars).map(([key, value]) => [
        key,
        finalVars && key in finalVars ? finalVars[key] : value,
      ]),
    );

  const rootStatus: SpanStatus =
    data.run.status === "error"
      ? "error"
      : data.run.status === "paused"
        ? "waiting"
        : data.run.status === "done"
          ? spans.some((s) => s.status === "warning")
            ? "warning"
            : "done"
          : "running";

  const root: RunSpan = {
    kind: "run",
    key: "run",
    status: rootStatus,
    start: 0,
    duration: terminal ? total : null,
    input: data.run.input,
    output: visible(
      finalVars ??
        spans.reduce<Record<string, unknown>>((vars, s) => ({ ...vars, ...s.output }), {}),
    ),
    error: data.run.error,
  };

  const rows: Span[] = [root];
  for (const span of spans) {
    const wait: WaitSpan | null = span.wait && {
      kind: "wait",
      key: `${span.key}:wait`,
      nodeId: span.nodeId,
      status: span.wait.decision ?? (span.wait.end === null ? "waiting" : span.status),
      start: span.wait.start,
      duration: span.wait.end === null ? null : span.wait.end - span.wait.start,
      message: span.wait.message,
    };
    rows.push({
      kind: "node",
      key: span.key,
      nodeId: span.nodeId,
      nodeType: span.nodeType,
      status: span.status,
      start: span.start,
      duration: span.end === null ? null : span.end - span.start,
      input: span.input,
      output: visible(withFinal(span.output)),
      error: span.error,
      usage: span.usage,
      branch: span.branch,
      attempts: span.retries.length + 1,
      wait,
    });
    rows.push(...attemptRows(span, total));
    if (wait) rows.push(wait);
  }

  const usages = spans.flatMap((s) => (s.usage ? [s.usage] : []));
  return {
    root,
    rows,
    total,
    live: !terminal,
    usage: usages.length
      ? {
          tokens: usages.reduce((sum, u) => sum + u.tokens, 0),
          costUsd: usages.reduce((sum, u) => sum + u.costUsd, 0),
        }
      : null,
  };
}

function attemptRows(span: Building, total: number): AttemptSpan[] {
  if (span.retries.length === 0) return [];
  const rows: AttemptSpan[] = [];
  let start = span.start;
  span.retries.forEach((retry, index) => {
    rows.push({
      kind: "attempt",
      key: `${span.key}:${index + 1}`,
      nodeId: span.nodeId,
      nodeType: span.nodeType,
      attempt: index + 1,
      status: "error",
      start,
      duration: Math.max(retry.at - start, 0),
      error: retry.error,
      retryDelayMs: retry.delayMs,
    });
    start = retry.at + retry.delayMs;
  });
  if ((span.end ?? total) >= start) {
    rows.push({
      kind: "attempt",
      key: `${span.key}:${span.retries.length + 1}`,
      nodeId: span.nodeId,
      nodeType: span.nodeType,
      attempt: span.retries.length + 1,
      status: span.status,
      start,
      duration: span.end === null ? null : span.end - start,
      error: span.error,
      retryDelayMs: null,
    });
  }
  return rows;
}

const TICK_STEPS = [
  10, 20, 50, 100, 200, 500, 1_000, 2_000, 5_000, 10_000, 15_000, 30_000, 60_000, 120_000,
  300_000, 600_000, 900_000, 1_800_000, 3_600_000,
];

export function ticks(total: number): number[] {
  const step =
    TICK_STEPS.find((s) => total / s <= 4) ?? Math.ceil(total / 4 / 3_600_000) * 3_600_000;
  const marks: number[] = [];
  for (let t = 0; t <= total; t += step) marks.push(t);
  return marks;
}

export function formatTick(ms: number): string {
  if (ms === 0) return "0";
  if (ms < 1_000) return `${ms}ms`;
  if (ms < 60_000) return `${ms / 1_000}s`;
  const minutes = Math.floor(ms / 60_000);
  const seconds = Math.round((ms % 60_000) / 1_000);
  return seconds ? `${minutes}m ${seconds}s` : `${minutes}m`;
}

export function formatDuration(ms: number): string {
  const rounded = Math.max(0, Math.round(ms));
  if (rounded < 1_000) return `${rounded}ms`;
  if (rounded < 10_000) return `${(rounded / 1_000).toFixed(2)}s`;
  if (rounded < 60_000) return `${(rounded / 1_000).toFixed(1)}s`;
  return `${Math.floor(rounded / 60_000)}m ${Math.floor((rounded % 60_000) / 1_000)}s`;
}

export function formatCost(usd: number, digits = 4): string {
  return `$${usd.toFixed(digits)}`;
}

export function formatTokens(count: number): string {
  return count.toLocaleString("en-US");
}
