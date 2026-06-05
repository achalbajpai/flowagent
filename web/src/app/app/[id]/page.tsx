export const dynamic = "force-dynamic";

import { notFound } from "next/navigation";
import { loadWorkflow } from "@/lib/workflow/actions";
import { Canvas } from "@/components/canvas/canvas";
import type { WorkflowGraph } from "@/lib/workflow/types";

export default async function EditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const workflow = await loadWorkflow(id);
  if (!workflow) notFound();

  const graph = workflow.graph as WorkflowGraph;

  return (
    <div className="h-screen">
      <Canvas
        workflowId={workflow.id}
        slug={workflow.slug}
        initialName={workflow.name}
        initialDescription={workflow.description}
        initialPublished={workflow.publishedAt != null}
        initialNodes={graph.nodes ?? []}
        initialEdges={graph.edges ?? []}
      />
    </div>
  );
}
