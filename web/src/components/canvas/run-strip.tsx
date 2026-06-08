"use client";

import type { Node } from "@xyflow/react";
import {
  CircleCheck,
  CirclePause,
  CircleX,
  LoaderCircle,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import { NODE_SPECS } from "@/lib/workflow/registry";
import { cn } from "@/lib/utils";
import { Elapsed } from "./ui";
import { errorLine, formatCost, type RunProgress } from "./run-progress";

interface StripState {
  icon: LucideIcon;
  tone: string;
  surface: string;
  bar?: string;
  title: string;
  detail?: string;
}

function labelOf(nodes: Node[], id: string | undefined): string | undefined {
  const node = nodes.find((n) => n.id === id);
  return Object.values(NODE_SPECS).find((spec) => spec.type === node?.type)?.label;
}

function stateOf(run: RunProgress, degraded: boolean, nodes: Node[]): StripState | null {
  switch (run.phase) {
    case "running":
      return {
        icon: LoaderCircle,
        tone: "text-run",
        surface: "border-run/40 bg-run/10",
        bar: "bg-run",
        title: "Running",
        detail: run.running.map((id) => labelOf(nodes, id)).filter(Boolean).join(", "),
      };
    case "paused":
      return {
        icon: CirclePause,
        tone: "text-accent",
        surface: "border-accent/40 bg-accent-tint/40",
        bar: "bg-accent",
        title: "Waiting for approval",
        detail: "Approve or deny it in the Output panel, or use the signed link from the email.",
      };
    case "done":
      return degraded
        ? {
            icon: TriangleAlert,
            tone: "text-accent",
            surface: "border-accent/40 bg-accent-tint/40",
            title: "Finished with warnings",
            detail: "Some nodes returned errors, see the output panel.",
          }
        : {
            icon: CircleCheck,
            tone: "text-ok",
            surface: "border-ok/40 bg-ok/10",
            title: "Run finished",
          };
    case "error": {
      const label = labelOf(nodes, run.failedNodeId);
      return {
        icon: CircleX,
        tone: "text-err",
        surface: "border-err/40 bg-err/10",
        title: label ? `${label} node failed` : "Run failed",
        detail: errorLine(run.error),
      };
    }
    case "idle":
      return null;
  }
}

export function RunStrip({
  run,
  degraded,
  nodes,
}: {
  run: RunProgress | null;
  degraded: boolean;
  nodes: Node[];
}) {
  const state = run && stateOf(run, degraded, nodes);
  if (!run || !state) return null;
  const Icon = state.icon;
  const settled = run.phase === "done" || run.phase === "error";

  return (
    <div className="absolute inset-x-0 top-0 z-10 bg-surface">
      <div
        className={cn(
          "relative flex h-10 items-center gap-2 border-b px-4 text-sm",
          state.surface,
        )}
      >
        <Icon
          size={16}
          className={cn("shrink-0", state.tone, run.phase === "running" && "animate-spin")}
        />
        <span className={cn("shrink-0 font-medium", state.tone)}>{state.title}</span>
        {state.detail && (
          <span
            className={cn("min-w-0 truncate", run.phase === "error" ? "text-err/80" : "text-fg-muted")}
            title={run.phase === "error" ? run.error : state.detail}
          >
            {state.detail}
          </span>
        )}
        <span className="ml-auto flex shrink-0 items-center divide-x divide-border text-fg-muted tabular-nums [&>*]:px-3 [&>*:last-child]:pr-0">
          {!settled && (
            <span>
              {run.finished} of {run.total} nodes
            </span>
          )}
          {run.phase === "done" && (
            <span>
              {run.finished} {run.finished === 1 ? "node" : "nodes"}
            </span>
          )}
          {run.phase === "done" && run.costUsd > 0 && <span>{formatCost(run.costUsd)}</span>}
          {run.startedAt !== undefined && (
            <Elapsed since={run.startedAt} until={run.finishedAt} className="font-medium text-fg" />
          )}
        </span>
        {state.bar && run.total > 0 && (
          <span
            aria-hidden
            className={cn("absolute bottom-0 left-0 h-0.5 transition-[width] duration-500", state.bar)}
            style={{ width: `${(run.finished / run.total) * 100}%` }}
          />
        )}
      </div>
    </div>
  );
}
