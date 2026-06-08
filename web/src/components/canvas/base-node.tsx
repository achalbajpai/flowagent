"use client";

import { Handle, Position } from "@xyflow/react";
import {
  CircleCheck,
  CircleDashed,
  CirclePause,
  CircleSlash,
  CircleX,
  LoaderCircle,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import { NODE_SPECS } from "@/lib/workflow/registry";
import type { NodeType } from "@/lib/workflow/types";
import { cn } from "@/lib/utils";
import { COLOR_LABELS, colorToken } from "./colors";
import { errorLine, formatCost, formatTokens, type NodeRun } from "./run-progress";
import { Elapsed } from "./ui";

export type NodeStatus =
  | "idle"
  | "pending"
  | "queued"
  | "running"
  | "paused"
  | "done"
  | "warning"
  | "error"
  | "skipped";

const STATUS_RING: Record<NodeStatus, string> = {
  idle: "ring-border",
  pending: "ring-border-strong",
  queued: "ring-border",
  running:
    "ring-run scale-[1.02] shadow-[0_0_18px_-2px_color-mix(in_oklch,var(--color-run)_55%,transparent)]",
  paused:
    "ring-accent shadow-[0_0_18px_-2px_color-mix(in_oklch,var(--color-accent)_50%,transparent)]",
  done: "ring-ok",
  warning:
    "ring-accent shadow-[0_0_18px_-2px_color-mix(in_oklch,var(--color-accent)_50%,transparent)]",
  error:
    "ring-err shadow-[0_0_18px_-2px_color-mix(in_oklch,var(--color-err)_50%,transparent)]",
  skipped: "ring-border opacity-60",
};

const RUN_LABEL: Partial<Record<NodeStatus, { icon: LucideIcon; label: string; tone: string }>> = {
  queued: { icon: CircleDashed, label: "Queued", tone: "text-fg-muted" },
  running: { icon: LoaderCircle, label: "Running", tone: "text-run" },
  paused: { icon: CirclePause, label: "Waiting for approval", tone: "text-accent" },
  done: { icon: CircleCheck, label: "Done", tone: "text-ok" },
  warning: { icon: TriangleAlert, label: "Warning", tone: "text-accent" },
  error: { icon: CircleX, label: "Failed", tone: "text-err" },
  skipped: { icon: CircleSlash, label: "Skipped", tone: "text-fg-muted" },
};

export function BaseNode({
  type,
  selected,
  status = "idle",
  summary,
  needsSetup,
  outputVar,
  disabled,
  colorLabel,
  run,
}: {
  type: NodeType;
  selected?: boolean;
  status?: NodeStatus;
  summary?: string;
  needsSetup?: boolean;
  outputVar?: string;
  disabled?: boolean;
  colorLabel?: string;
  run?: NodeRun;
}) {
  const spec = NODE_SPECS[type];
  const Icon = spec.icon;
  const labelColor = colorToken(COLOR_LABELS, colorLabel);
  const showSetup = needsSetup && status === "idle";
  const [firstOutput, ...moreOutputs] = spec.outputs;
  const branching = moreOutputs.length > 0;
  const extraRows = Math.max(outputVar ? 1 : 0, moreOutputs.length);

  return (
    <div
      data-status={status}
      className={cn(
        "relative w-56 overflow-hidden rounded-md border border-border bg-surface ring-2 transition-all duration-300",
        STATUS_RING[status],
        showSetup && "ring-accent/40",
        selected && "border-accent",
        disabled && "opacity-50 grayscale",
      )}
    >
      {labelColor && (
        <span
          aria-hidden
          className="absolute inset-y-0 left-0 w-1"
          style={{ background: labelColor }}
        />
      )}

      <div className="flex items-center gap-2.5 border-b border-border px-3 py-2.5">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-accent-tint text-accent">
          <Icon size={16} />
        </span>
        <span className="truncate text-base font-medium text-fg">{spec.label}</span>
        {showSetup && (
          <span
            className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
            title="Needs configuration"
          />
        )}
      </div>

      <div className="min-h-15 space-y-1 py-2.5">
        <div className="relative flex items-center gap-2 px-3">
          <Handle type="target" position={Position.Left} className="bg-border-strong!" />
          {showSetup ? (
            <p className="min-w-0 flex-1 truncate text-sm text-accent">Click to configure</p>
          ) : (
            <p className="min-w-0 flex-1 truncate font-mono text-sm text-fg-muted">{summary}</p>
          )}
          <Port id={firstOutput} label={branching ? firstOutput : undefined} />
        </div>
        {Array.from({ length: extraRows }, (_, i) => (
          <div key={i} className="relative flex items-center gap-2 px-3 text-xs text-fg-muted">
            {i === 0 && outputVar && (
              <p className="min-w-0 flex-1 truncate">
                outputs <span className="font-mono text-accent">{outputVar}</span>
              </p>
            )}
            {moreOutputs[i] && (
              <span className="ml-auto">
                <Port id={moreOutputs[i]} label={moreOutputs[i]} />
              </span>
            )}
          </div>
        ))}
      </div>

      {run && <RunFooter type={type} run={run} />}
    </div>
  );
}

function Port({ id, label }: { id: string; label?: string }) {
  return (
    <>
      {label && <span className="shrink-0 text-xs text-fg-muted">{label}</span>}
      <Handle id={id} type="source" position={Position.Right} className="bg-accent!" />
    </>
  );
}

function RunFooter({ type, run }: { type: NodeType; run: NodeRun }) {
  const meta = RUN_LABEL[run.status];
  if (!meta) return null;
  const Icon = meta.icon;
  const finished = run.status === "done" || run.status === "warning";
  const usage =
    finished && run.tokens
      ? [formatTokens(run.tokens), run.costUsd ? formatCost(run.costUsd) : null]
          .filter(Boolean)
          .join(" · ")
      : null;
  const decision =
    finished && type === "approve" ? (run.branch === "false" ? "Denied" : "Approved") : null;
  const label = run.status === "error" ? errorLine(run.error) : (usage ?? decision ?? meta.label);
  const timed = run.status === "running" || run.status === "paused" || finished;

  return (
    <div className="flex items-center gap-1.5 border-t border-border px-3 py-2 text-sm">
      <Icon
        size={14}
        className={cn("shrink-0", meta.tone, run.status === "running" && "animate-spin")}
      />
      <span
        className={cn("min-w-0 flex-1 truncate font-medium", usage ? "text-fg" : meta.tone)}
        title={run.status === "error" ? run.error : undefined}
      >
        {label}
      </span>
      {timed && run.startedAt !== undefined && (
        <Elapsed
          since={run.startedAt}
          until={run.finishedAt}
          className="shrink-0 font-medium text-fg"
        />
      )}
    </div>
  );
}
