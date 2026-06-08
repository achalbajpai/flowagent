"use server";

import { and, asc, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/session";
import { requireWorkflowAccess } from "@/lib/workspace/rbac";
import { NODE_TYPES, type NodeType } from "./types";

type RunRow = typeof schema.runs.$inferSelect;
type EventRow = typeof schema.runEvents.$inferSelect;

export type TraceRunStatus = RunRow["status"];

export type TraceEvent =
  | { kind: "start"; nodeId: string; at: number; nodeType: NodeType; input: Record<string, string> }
  | {
      kind: "finish";
      nodeId: string;
      at: number;
      output: Record<string, unknown>;
      branch: string | null;
      degraded: boolean;
    }
  | { kind: "error"; nodeId: string; at: number; error: string }
  | {
      kind: "usage";
      nodeId: string;
      at: number;
      model: string | null;
      promptTokens: number;
      completionTokens: number;
      tokens: number;
      costUsd: number;
    }
  | { kind: "retry"; nodeId: string; at: number; error: string; delayMs: number }
  | { kind: "interrupt"; at: number; message: string | null }
  | { kind: "decision"; at: number; decision: "approved" | "denied" };

export interface RunTraceData {
  run: {
    id: string;
    status: TraceRunStatus;
    input: string;
    output: Record<string, unknown> | null;
    error: string | null;
    startedAt: number;
    finishedAt: number | null;
  };
  events: TraceEvent[];
  now: number;
}

const startPayload = z.object({
  type: z.enum(NODE_TYPES),
  input: z.record(z.string(), z.string()).default({}),
});
const finishPayload = z.object({
  vars: z.record(z.string(), z.unknown()).default({}),
  branch: z.string().nullish(),
  degraded: z.boolean().default(false),
});
const errorPayload = z.object({ error: z.string().default("Node failed.") });
const logPayload = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("usage"),
    model: z.string().nullish(),
    prompt_tokens: z.number().default(0),
    completion_tokens: z.number().default(0),
    total_tokens: z.number().default(0),
    cost_usd: z.number().default(0),
  }),
  z.object({
    kind: z.literal("retry"),
    error: z.string().default(""),
    delay_s: z.number().default(0),
  }),
]);
const interruptPayload = z.object({ message: z.string().nullish() });
const runInput = z.object({ input: z.string() });
const runOutput = z.object({ vars: z.record(z.string(), z.unknown()) });

function toTraceEvent(row: EventRow): TraceEvent | null {
  const at = row.createdAt.getTime();
  const nodeId = row.nodeId;
  switch (row.type) {
    case "node_start": {
      const p = startPayload.safeParse(row.payload);
      return p.success
        ? { kind: "start", nodeId, at, nodeType: p.data.type, input: p.data.input }
        : null;
    }
    case "node_finish": {
      const p = finishPayload.safeParse(row.payload ?? {});
      return p.success
        ? {
            kind: "finish",
            nodeId,
            at,
            output: p.data.vars,
            branch: p.data.branch ?? null,
            degraded: p.data.degraded,
          }
        : null;
    }
    case "node_error": {
      const p = errorPayload.safeParse(row.payload ?? {});
      return p.success ? { kind: "error", nodeId, at, error: p.data.error } : null;
    }
    case "log": {
      const p = logPayload.safeParse(row.payload);
      if (!p.success) return null;
      if (p.data.kind === "retry") {
        return {
          kind: "retry",
          nodeId,
          at,
          error: p.data.error,
          delayMs: p.data.delay_s * 1000,
        };
      }
      return {
        kind: "usage",
        nodeId,
        at,
        model: p.data.model ?? null,
        promptTokens: p.data.prompt_tokens,
        completionTokens: p.data.completion_tokens,
        tokens: row.tokens ?? p.data.total_tokens,
        costUsd: row.costUsd == null ? p.data.cost_usd : Number(row.costUsd),
      };
    }
    case "interrupt": {
      const p = interruptPayload.safeParse(row.payload ?? {});
      return { kind: "interrupt", at, message: p.success ? (p.data.message ?? null) : null };
    }
    case "approved":
    case "denied":
      return { kind: "decision", at, decision: row.type };
    case "run_status":
      return null;
    default: {
      const _exhaustive: never = row.type;
      return _exhaustive;
    }
  }
}

export async function getRunTrace({
  workflowId,
  runId,
}: {
  workflowId: string;
  runId: string | null;
}): Promise<RunTraceData | null> {
  const user = await requireUser();
  if (!(await requireWorkflowAccess(workflowId, user.id, "viewer"))) return null;

  const [run] = await db
    .select()
    .from(schema.runs)
    .where(
      runId
        ? and(eq(schema.runs.workflowId, workflowId), eq(schema.runs.id, runId))
        : eq(schema.runs.workflowId, workflowId),
    )
    .orderBy(desc(schema.runs.startedAt))
    .limit(1);
  if (!run) return null;

  const rows = await db
    .select()
    .from(schema.runEvents)
    .where(eq(schema.runEvents.runId, run.id))
    .orderBy(asc(schema.runEvents.createdAt));

  const input = runInput.safeParse(run.input);
  const output = runOutput.safeParse(run.output);
  return {
    run: {
      id: run.id,
      status: run.status,
      input: input.success ? input.data.input : "",
      output: output.success ? output.data.vars : null,
      error: run.error,
      startedAt: run.startedAt.getTime(),
      finishedAt: run.finishedAt?.getTime() ?? null,
    },
    events: rows.flatMap((row) => toTraceEvent(row) ?? []),
    now: Date.now(),
  };
}
