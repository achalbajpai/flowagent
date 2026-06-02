import type { WorkflowGraph } from "./types";

export const CURRENT_SCHEMA_VERSION = 1;

type Migration = (graph: WorkflowGraph) => WorkflowGraph;

const MIGRATIONS: Record<number, Migration> = {};

export function migrateGraph(
  graph: WorkflowGraph,
  fromVersion: number,
): { graph: WorkflowGraph; version: number } {
  let current = graph;
  let version = fromVersion;

  while (version < CURRENT_SCHEMA_VERSION) {
    const migration = MIGRATIONS[version];
    if (!migration) break;
    current = migration(current);
    version += 1;
  }

  return { graph: current, version };
}
