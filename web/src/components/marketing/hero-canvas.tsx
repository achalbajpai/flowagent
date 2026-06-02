"use client";

import { useCallback, useEffect, useRef } from "react";
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  BackgroundVariant,
  Controls,
  addEdge,
  useNodesState,
  useEdgesState,
  type Node,
  type Edge,
  type Connection,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { nodeTypes } from "@/components/canvas/node-types";
import type { NodeStatus } from "@/components/canvas/base-node";

const INITIAL_NODES: Node[] = [
  {
    id: "search",
    type: "search",
    position: { x: 0, y: 40 },
    data: { config: { queryTemplate: "{{input}}" }, status: "idle" },
  },
  {
    id: "llm",
    type: "llm",
    position: { x: 300, y: 0 },
    data: { config: { promptTemplate: "Summarize {{search}}" }, status: "idle" },
  },
  {
    id: "approve",
    type: "approve",
    position: { x: 300, y: 180 },
    data: { config: { message: "Send this?" }, status: "idle" },
  },
  {
    id: "email",
    type: "email",
    position: { x: 600, y: 140 },
    data: { config: { to: "you@team.com" }, status: "idle" },
  },
];

const INITIAL_EDGES: Edge[] = [
  { id: "e1", source: "search", target: "llm", animated: true },
  { id: "e2", source: "llm", target: "approve", animated: true },
  {
    id: "e3",
    source: "approve",
    sourceHandle: "true",
    target: "email",
    animated: true,
  },
];

const SEQUENCE = ["search", "llm", "approve", "email"];

function HeroCanvasInner() {
  const [nodes, setNodes, onNodesChange] = useNodesState(INITIAL_NODES);
  const [edges, setEdges, onEdgesChange] = useEdgesState(INITIAL_EDGES);
  const interacted = useRef(false);

  const onConnect = useCallback(
    (c: Connection) => setEdges((eds) => addEdge({ ...c, animated: true }, eds)),
    [setEdges],
  );

  const setStatus = useCallback(
    (id: string, status: NodeStatus) =>
      setNodes((nds) =>
        nds.map((n) =>
          n.id === id ? { ...n, data: { ...n.data, status } } : n,
        ),
      ),
    [setNodes],
  );

  const stopAutoplay = useCallback(() => {
    interacted.current = true;
  }, []);

  useEffect(() => {
    let timers: ReturnType<typeof setTimeout>[] = [];

    function play() {
      if (interacted.current) return;
      SEQUENCE.forEach((id) => setStatus(id, "idle"));
      SEQUENCE.forEach((id, i) => {
        timers.push(setTimeout(() => setStatus(id, "running"), i * 900 + 200));
        timers.push(setTimeout(() => setStatus(id, "done"), i * 900 + 850));
      });
      timers.push(setTimeout(play, SEQUENCE.length * 900 + 1800));
    }

    play();
    return () => timers.forEach(clearTimeout);
  }, [setStatus]);

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      onConnect={onConnect}
      onNodeDragStart={stopAutoplay}
      onSelectionChange={() => {}}
      onPointerDown={stopAutoplay}
      nodeTypes={nodeTypes}
      fitView
      fitViewOptions={{ padding: 0.3 }}
      nodesDraggable
      nodesConnectable
      elementsSelectable
      zoomOnScroll={false}
      panOnScroll={false}
      preventScrolling={false}
      proOptions={{ hideAttribution: true }}
      deleteKeyCode={["Backspace", "Delete"]}
    >
      <Background
        variant={BackgroundVariant.Cross}
        gap={28}
        color="var(--color-grid)"
      />
      <Controls
        showInteractive={false}
        className="border-border! bg-surface!"
      />
    </ReactFlow>
  );
}

export function HeroCanvas() {
  return (
    <ReactFlowProvider>
      <HeroCanvasInner />
    </ReactFlowProvider>
  );
}
