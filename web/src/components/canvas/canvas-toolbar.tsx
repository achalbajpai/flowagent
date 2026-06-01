"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { Node, Edge } from "@xyflow/react";
import { saveWorkflow } from "@/lib/workflow/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ThemeToggle } from "@/components/theme/theme-toggle";

interface Props {
  workflowId: string;
  initialName: string;
  initialDescription: string;
  getGraph: () => { nodes: Node[]; edges: Edge[] };
}

export function CanvasToolbar({
  workflowId,
  initialName,
  initialDescription,
  getGraph,
}: Props) {
  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState(initialDescription);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSave() {
    setMessage(null);
    startTransition(async () => {
      try {
        const result = await saveWorkflow({
          id: workflowId,
          name,
          description,
          graph: getGraph(),
        });
        setMessage(
          result.ok ? "Saved" : `Saved · ${result.errors[0] ?? "has warnings"}`,
        );
      } catch {
        setMessage("Save failed");
      }
    });
  }

  return (
    <header className="flex items-center gap-3 border-b border-border bg-surface px-4 py-2">
      <Link href="/app" className="text-fg-muted hover:text-fg">
        <ArrowLeft size={16} />
      </Link>
      <Input
        value={name}
        onChange={(e) => setName(e.target.value)}
        className="h-8 max-w-48 font-medium"
        aria-label="Workflow name"
      />
      <Input
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="Description (used as the tool description)"
        className="h-8 flex-1"
        aria-label="Workflow description"
      />
      {message && <span className="text-xs text-fg-muted">{message}</span>}
      <ThemeToggle />
      <Button size="sm" onClick={onSave} disabled={pending}>
        {pending ? "Saving…" : "Save"}
      </Button>
    </header>
  );
}
