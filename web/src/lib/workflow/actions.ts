"use server";

import { eq, and, desc } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/session";
import { workflowGraphSchema, type WorkflowGraph } from "./types";
import { validateGraph } from "./validate";
import { migrateGraph, CURRENT_SCHEMA_VERSION } from "./migrate";

function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 48) || "workflow"
  );
}

export async function listWorkflows() {
  const user = await requireUser();
  return db
    .select({
      id: schema.workflows.id,
      name: schema.workflows.name,
      updatedAt: schema.workflows.updatedAt,
    })
    .from(schema.workflows)
    .where(eq(schema.workflows.userId, user.id))
    .orderBy(desc(schema.workflows.updatedAt));
}

export async function createWorkflow(name: string) {
  const user = await requireUser();
  const [row] = await db
    .insert(schema.workflows)
    .values({
      userId: user.id,
      name,
      slug: slugify(name),
      graph: { nodes: [], edges: [] },
    })
    .returning({ id: schema.workflows.id });
  return row.id;
}

export async function loadWorkflow(id: string) {
  const user = await requireUser();
  const [row] = await db
    .select()
    .from(schema.workflows)
    .where(and(eq(schema.workflows.id, id), eq(schema.workflows.userId, user.id)))
    .limit(1);
  if (!row) return null;

  const parsed = workflowGraphSchema.safeParse(row.graph);
  if (parsed.success) {
    const { graph } = migrateGraph(parsed.data, row.schemaVersion ?? 1);
    return { ...row, graph };
  }
  return row;
}

export async function saveWorkflow(input: {
  id: string;
  name: string;
  description: string;
  graph: unknown;
}) {
  const user = await requireUser();

  const graph = workflowGraphSchema.parse(input.graph);
  const validation = validateGraph(graph);

  const [updated] = await db
    .update(schema.workflows)
    .set({
      name: input.name,
      slug: slugify(input.name),
      description: input.description,
      graph,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(schema.workflows.id, input.id),
        eq(schema.workflows.userId, user.id),
      ),
    )
    .returning({ id: schema.workflows.id });

  if (!updated) {
    throw new Error("Workflow not found");
  }

  return { ok: validation.ok, errors: validation.errors };
}

export async function exportWorkflow(id: string) {
  const user = await requireUser();
  const [row] = await db
    .select()
    .from(schema.workflows)
    .where(and(eq(schema.workflows.id, id), eq(schema.workflows.userId, user.id)))
    .limit(1);
  if (!row) throw new Error("Workflow not found");

  return {
    name: row.name,
    description: row.description,
    graph: row.graph as WorkflowGraph,
    schemaVersion: row.schemaVersion ?? CURRENT_SCHEMA_VERSION,
  };
}

export async function importWorkflow(data: {
  name: string;
  description?: string;
  graph: unknown;
  schemaVersion?: number;
}) {
  const user = await requireUser();

  const parsed = workflowGraphSchema.parse(data.graph);
  const { graph } = migrateGraph(parsed, data.schemaVersion ?? 1);

  const [inserted] = await db
    .insert(schema.workflows)
    .values({
      userId: user.id,
      name: data.name,
      slug: slugify(data.name),
      description: data.description ?? "",
      graph,
      schemaVersion: CURRENT_SCHEMA_VERSION,
    })
    .returning({ id: schema.workflows.id });
  return inserted.id;
}

export async function deleteWorkflow(id: string) {
  const user = await requireUser();
  await db
    .delete(schema.workflows)
    .where(and(eq(schema.workflows.id, id), eq(schema.workflows.userId, user.id)));
}

export async function publishWorkflow(id: string) {
  const user = await requireUser();
  const [row] = await db
    .select()
    .from(schema.workflows)
    .where(and(eq(schema.workflows.id, id), eq(schema.workflows.userId, user.id)))
    .limit(1);
  if (!row) throw new Error("Workflow not found");

  const validation = validateGraph(row.graph as WorkflowGraph);
  if (!validation.ok) {
    return { ok: false, errors: validation.errors };
  }

  await db
    .update(schema.workflows)
    .set({ publishedGraph: row.graph, publishedAt: new Date() })
    .where(eq(schema.workflows.id, id));
  return { ok: true, errors: [] };
}
