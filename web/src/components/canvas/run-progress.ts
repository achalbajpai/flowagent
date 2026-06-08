import type { Edge, Node } from "@xyflow/react";
import { NODE_SPECS } from "@/lib/workflow/registry";
import type { RunError, RunEvent, RunStatus } from "@/lib/ws/use-run-socket";
import type { NodeStatus } from "./base-node";

export interface NodeRun {
  status: NodeStatus;
  startedAt?: number;
  finishedAt?: number;
  branch?: string;
  tokens?: number;
  costUsd?: number;
  error?: string;
}

export type EdgeRun = "active" | "taken" | "skipped";

export interface RunProgress {
  phase: RunStatus;
  nodes: Record<string, NodeRun>;
  edges: Record<string, EdgeRun>;
  startedAt?: number;
  finishedAt?: number;
  finished: number;
  total: number;
  costUsd: number;
  running: string[];
  failedNodeId?: string;
  error?: string;
}

const STARTED = new Set<NodeStatus>(["running", "paused", "done", "warning", "error"]);
const FINISHED = new Set<NodeStatus>(["done", "warning", "error"]);
const SUCCEEDED = new Set<NodeStatus>(["done", "warning"]);
const BRANCHING = new Set<string>(
  Object.values(NODE_SPECS)
    .filter((spec) => spec.outputs.length > 1)
    .map((spec) => spec.type),
);

function pause(runs: Record<string, NodeRun>, nodeId: string) {
  const target = runs[nodeId];
  if (target?.status === "running") {
    target.status = "paused";
    return;
  }
  for (const run of Object.values(runs)) {
    if (run.status === "running") run.status = "paused";
  }
}

export function deriveRunProgress({
  events,
  nodes,
  edges,
  status,
  error,
}: {
  events: RunEvent[];
  nodes: Node[];
  edges: Edge[];
  status: RunStatus;
  error: RunError | null;
}): RunProgress | null {
  if (status === "idle" && events.length === 0) return null;

  const runs: Record<string, NodeRun> = {};
  let phase: RunStatus = events.length > 0 ? "running" : status;
  let runError = events.length > 0 ? undefined : error?.message;
  let startedAt: number | undefined;
  let finishedAt: number | undefined;

  const ordered = [...events].sort((a, b) => (a.ts ?? 0) - (b.ts ?? 0));
  for (const event of ordered) {
    startedAt ??= event.ts;
    const payload = event.payload ?? {};
    const current = runs[event.nodeId];
    switch (event.type) {
      case "node_start":
        if (phase === "paused") phase = "running";
        if (current?.status === "running" || current?.status === "paused") {
          current.status = "running";
        } else {
          runs[event.nodeId] = { status: "running", startedAt: event.ts };
        }
        break;
      case "node_finish": {
        const run = current ?? (runs[event.nodeId] = { status: "running" });
        if (FINISHED.has(run.status)) break;
        run.status = payload.degraded === true ? "warning" : "done";
        run.finishedAt = event.ts;
        if (typeof payload.branch === "string") run.branch = payload.branch;
        break;
      }
      case "node_error": {
        const run = current ?? (runs[event.nodeId] = { status: "running" });
        run.status = "error";
        run.error = String(payload.error ?? "Node failed.");
        run.finishedAt = event.ts;
        break;
      }
      case "log":
        if (payload.kind === "usage" && current) {
          current.tokens = Number(payload.total_tokens) || 0;
          current.costUsd = Number(payload.cost_usd) || 0;
        }
        break;
      case "interrupt":
        phase = "paused";
        pause(runs, event.nodeId);
        break;
      case "run_status":
        if (payload.status === "paused") {
          phase = "paused";
          pause(runs, event.nodeId);
        } else if (payload.status === "running") {
          phase = "running";
        } else if (payload.status === "done" || payload.status === "error") {
          phase = payload.status;
          finishedAt = event.ts;
          if (payload.status === "error") runError = String(payload.error ?? "The run failed.");
        }
        break;
    }
  }

  const graphNodes = nodes.filter((n) => n.type !== "note");
  const byId = new Map(graphNodes.map((n) => [n.id, n]));
  const incoming = new Map<string, Edge[]>();
  for (const edge of edges) {
    if (!byId.has(edge.source) || !byId.has(edge.target)) continue;
    incoming.set(edge.target, [...(incoming.get(edge.target) ?? []), edge]);
  }

  const dead = new Set<string>();
  const edgeDead = (edge: Edge) => {
    if (dead.has(edge.source)) return true;
    const source = runs[edge.source];
    if (!source || !SUCCEEDED.has(source.status) || !BRANCHING.has(byId.get(edge.source)?.type ?? "")) {
      return false;
    }
    return (source.branch ?? "true") !== (edge.sourceHandle ?? "true");
  };
  for (let changed = true; changed; ) {
    changed = false;
    for (const node of graphNodes) {
      if (dead.has(node.id) || STARTED.has(runs[node.id]?.status ?? "idle")) continue;
      const into = incoming.get(node.id);
      if (into && into.every(edgeDead)) {
        dead.add(node.id);
        changed = true;
      }
    }
  }

  const terminal = phase === "done" || phase === "error";
  const showNodes = events.length > 0 || phase === "running";
  const nodeRuns: Record<string, NodeRun> = {};
  for (const node of showNodes ? graphNodes : []) {
    const run = runs[node.id];
    const disabled = node.data.disabled === true;
    nodeRuns[node.id] =
      run && STARTED.has(run.status)
        ? run
        : { status: disabled || dead.has(node.id) || terminal ? "skipped" : "queued" };
  }

  const edgeRuns: Record<string, EdgeRun> = {};
  for (const edge of edges) {
    const source = nodeRuns[edge.source]?.status;
    const target = nodeRuns[edge.target]?.status;
    if (!source || !target) continue;
    if (source === "skipped" || target === "skipped" || edgeDead(edge)) {
      edgeRuns[edge.id] = "skipped";
    } else if (FINISHED.has(source) && target === "running") {
      edgeRuns[edge.id] = "active";
    } else if (FINISHED.has(source) && STARTED.has(target)) {
      edgeRuns[edge.id] = "taken";
    }
  }

  const all = Object.entries(nodeRuns);
  return {
    phase,
    nodes: nodeRuns,
    edges: edgeRuns,
    startedAt,
    finishedAt,
    finished: all.filter(([, r]) => FINISHED.has(r.status)).length,
    total: all.filter(([, r]) => r.status !== "skipped").length,
    costUsd: all.reduce((sum, [, r]) => sum + (r.costUsd ?? 0), 0),
    running: all.filter(([, r]) => r.status === "running").map(([id]) => id),
    failedNodeId: all.find(([, r]) => r.status === "error")?.[0],
    error: runError,
  };
}

export function formatDuration(ms: number): string {
  if (ms < 100) return "<0.1s";
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`;
  const minutes = Math.floor(ms / 60_000);
  const seconds = Math.floor((ms % 60_000) / 1000);
  return `${minutes}m ${String(seconds).padStart(2, "0")}s`;
}

export function formatCost(usd: number): string {
  if (usd < 0.0001) return "<$0.0001";
  return `$${usd.toFixed(usd < 1 ? 4 : 2)}`;
}

export function formatTokens(tokens: number): string {
  return `${tokens.toLocaleString("en-US")} tok`;
}

export function errorLine(message: string | undefined): string {
  const lines = (message ?? "").split("\n").map((line) => line.trim()).filter(Boolean);
  return lines.at(-1) ?? "Failed";
}
