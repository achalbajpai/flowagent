"use client";

import type { Node } from "@xyflow/react";
import { NODE_SPECS } from "@/lib/workflow/registry";
import type { NodeType } from "@/lib/workflow/types";
import { Kicker } from "@/components/brand/kicker";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { FlowNodeData } from "./node-types";

interface Props {
  node: Node | null;
  onChange: (nodeId: string, config: Record<string, unknown>) => void;
  onDelete: (nodeId: string) => void;
}

export function ConfigSidebar({ node, onChange, onDelete }: Props) {
  if (!node) {
    return (
      <aside className="w-72 shrink-0 border-l border-border bg-surface p-4">
        <Kicker>Inspector</Kicker>
        <p className="mt-3 text-sm text-fg-muted">Select a node to configure.</p>
      </aside>
    );
  }

  const type = node.type as NodeType;
  const spec = NODE_SPECS[type];
  const config = (node.data as FlowNodeData).config ?? {};

  function update(key: string, raw: string, kind: string) {
    const value = kind === "number" ? Number(raw) : raw;
    onChange(node!.id, { ...config, [key]: value });
  }

  return (
    <aside className="flex w-72 shrink-0 flex-col border-l border-border bg-surface">
      <div className="flex items-center justify-between border-b border-border p-4">
        <Kicker>{spec.label}</Kicker>
        <Button variant="ghost" size="sm" onClick={() => onDelete(node.id)}>
          Delete
        </Button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {spec.fields.map((field) => {
          const value = config[field.key] ?? "";
          return (
            <label key={field.key} className="block">
              <span className="mb-1 block text-xs text-fg-muted">
                {field.label}
              </span>
              {field.kind === "textarea" ? (
                <textarea
                  value={String(value)}
                  onChange={(e) => update(field.key, e.target.value, field.kind)}
                  rows={4}
                  className="w-full rounded-md border border-border bg-bg px-3 py-2 font-mono text-xs text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
                />
              ) : field.kind === "select" ? (
                <select
                  value={String(value)}
                  onChange={(e) => update(field.key, e.target.value, field.kind)}
                  className="h-9 w-full rounded-md border border-border bg-bg px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
                >
                  {field.options?.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              ) : (
                <Input
                  type={field.kind === "number" ? "number" : "text"}
                  value={String(value)}
                  onChange={(e) => update(field.key, e.target.value, field.kind)}
                />
              )}
            </label>
          );
        })}
      </div>
    </aside>
  );
}
