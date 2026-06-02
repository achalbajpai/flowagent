"use client";

import { useCallback, useRef, useState } from "react";
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  addEdge,
  useNodesState,
  useEdgesState,
  useReactFlow,
  type Node,
  type Edge,
  type Connection,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { nanoid } from "nanoid";
import { nodeTypes } from "./node-types";
import { Palette } from "./palette";
import { ConfigSidebar } from "./config-sidebar";
import { CanvasToolbar } from "./canvas-toolbar";
import { defaultConfig } from "@/lib/workflow/registry";
import type { NodeType } from "@/lib/workflow/types";
import { useRunSocket } from "@/lib/ws/use-run-socket";

interface Props {
  workflowId: string;
  initialName: string;
  initialDescription: string;
  initialNodes: Node[];
  initialEdges: Edge[];
}

function CanvasInner({
  workflowId,
  initialName,
  initialDescription,
  initialNodes,
  initialEdges,
}: Props) {
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const wrapper = useRef<HTMLDivElement>(null);
  const { screenToFlowPosition } = useReactFlow();
  const { statuses, runStatus, startRun } = useRunSocket();

  const styledNodes = nodes.map((n) => ({
    ...n,
    data: { ...n.data, status: statuses[n.id] ?? "idle" },
  }));

  const onConnect = useCallback(
    (connection: Connection) => setEdges((eds) => addEdge(connection, eds)),
    [setEdges],
  );

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();
      const type = event.dataTransfer.getData(
        "application/flowagent-node",
      ) as NodeType;
      if (!type) return;

      const position = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });
      const newNode: Node = {
        id: nanoid(8),
        type,
        position,
        data: { config: defaultConfig(type) },
      };
      setNodes((nds) => nds.concat(newNode));
    },
    [screenToFlowPosition, setNodes],
  );

  const updateConfig = useCallback(
    (nodeId: string, config: Record<string, unknown>) => {
      setNodes((nds) =>
        nds.map((n) =>
          n.id === nodeId ? { ...n, data: { ...n.data, config } } : n,
        ),
      );
    },
    [setNodes],
  );

  const deleteNode = useCallback(
    (nodeId: string) => {
      setNodes((nds) => nds.filter((n) => n.id !== nodeId));
      setEdges((eds) =>
        eds.filter((e) => e.source !== nodeId && e.target !== nodeId),
      );
      setSelectedId(null);
    },
    [setNodes, setEdges],
  );

  const selectedNode = nodes.find((n) => n.id === selectedId) ?? null;

  return (
    <div className="flex h-full flex-col">
      <CanvasToolbar
        workflowId={workflowId}
        initialName={initialName}
        initialDescription={initialDescription}
        getGraph={() => ({ nodes, edges })}
        runStatus={runStatus}
        onRun={(input) => startRun(workflowId, input)}
      />
      <div className="flex flex-1 overflow-hidden">
        <Palette />
        <div
          ref={wrapper}
          className="relative flex-1"
          onDragOver={(e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = "move";
          }}
          onDrop={onDrop}
        >
          <ReactFlow
            nodes={styledNodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={(_, node) => setSelectedId(node.id)}
            onPaneClick={() => setSelectedId(null)}
            nodeTypes={nodeTypes}
            fitView
            proOptions={{ hideAttribution: true }}
          >
            <Background variant={BackgroundVariant.Cross} gap={28} color="var(--color-grid)" />
            <Controls className="!border-border !bg-surface" />
            <MiniMap
              className="!border !border-border !bg-surface"
              maskColor="color-mix(in oklch, var(--color-bg) 70%, transparent)"
              nodeColor="var(--color-accent)"
            />
          </ReactFlow>
        </div>
        <ConfigSidebar
          node={selectedNode}
          onChange={updateConfig}
          onDelete={deleteNode}
        />
      </div>
    </div>
  );
}

export function Canvas(props: Props) {
  return (
    <ReactFlowProvider>
      <CanvasInner {...props} />
    </ReactFlowProvider>
  );
}
