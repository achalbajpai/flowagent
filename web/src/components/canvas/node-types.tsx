"use client";

import { memo } from "react";
import type { NodeProps } from "@xyflow/react";
import { BaseNode, type NodeStatus } from "./base-node";
import { NODE_TYPES, type NodeType } from "@/lib/workflow/types";
import { NODE_SPECS } from "@/lib/workflow/registry";
import { NoteNode } from "./note-node";

export interface FlowNodeData {
  config: Record<string, unknown>;
  status?: NodeStatus;
  disabled?: boolean;
  colorLabel?: string;
  [key: string]: unknown;
}

function summarize(type: NodeType, config: Record<string, unknown>): string {
  const firstField = NODE_SPECS[type].fields[0]?.key;
  const value = firstField ? config[firstField] : undefined;
  return typeof value === "string" && value ? value : NODE_SPECS[type].description;
}

function makeNodeComponent(type: NodeType) {
  function NodeComponent({ data, selected }: NodeProps) {
    const nodeData = data as FlowNodeData;
    return (
      <BaseNode
        type={type}
        selected={selected}
        status={nodeData.status}
        summary={summarize(type, nodeData.config)}
        disabled={nodeData.disabled}
        colorLabel={nodeData.colorLabel}
      />
    );
  }
  NodeComponent.displayName = `${type}Node`;
  return memo(NodeComponent);
}

export const nodeTypes = {
  ...Object.fromEntries(NODE_TYPES.map((type) => [type, makeNodeComponent(type)])),
  note: NoteNode,
};
