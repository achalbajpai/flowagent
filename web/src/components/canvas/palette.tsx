"use client";

import { NODE_TYPES } from "@/lib/workflow/types";
import { NODE_SPECS } from "@/lib/workflow/registry";
import { Kicker } from "@/components/brand/kicker";

export function Palette() {
  return (
    <aside className="w-52 shrink-0 border-r border-border bg-surface p-3">
      <Kicker>Nodes</Kicker>
      <div className="mt-3 space-y-2">
        {NODE_TYPES.map((type) => {
          const spec = NODE_SPECS[type];
          const Icon = spec.icon;
          return (
            <div
              key={type}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData("application/flowagent-node", type);
                e.dataTransfer.effectAllowed = "move";
              }}
              className="flex cursor-grab items-center gap-2 rounded-md border border-border bg-bg px-3 py-2 text-sm transition-colors hover:border-border-strong active:cursor-grabbing"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded bg-accent-tint text-accent">
                <Icon size={14} />
              </span>
              {spec.label}
            </div>
          );
        })}
      </div>
    </aside>
  );
}
