"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { NodeStatus } from "@/components/canvas/base-node";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const WS_URL = process.env.NEXT_PUBLIC_WS_URL ?? "ws://localhost:8000";

export interface RunEvent {
  nodeId: string;
  type: string;
  payload: Record<string, unknown> | null;
}

export type RunStatus = "idle" | "running" | "paused" | "done" | "error";

export function useRunSocket() {
  const [statuses, setStatuses] = useState<Record<string, NodeStatus>>({});
  const [runStatus, setRunStatus] = useState<RunStatus>("idle");
  const [runId, setRunId] = useState<string | null>(null);
  const socketRef = useRef<WebSocket | null>(null);

  const applyEvent = useCallback((event: RunEvent) => {
    if (event.type === "run_status") {
      const status = (event.payload?.status as RunStatus) ?? "running";
      setRunStatus(status);
      return;
    }
    const next: NodeStatus | null =
      event.type === "node_start"
        ? "running"
        : event.type === "node_finish"
          ? "done"
          : event.type === "node_error"
            ? "error"
            : event.type === "interrupt"
              ? "pending"
              : null;
    if (next) {
      setStatuses((prev) => ({ ...prev, [event.nodeId]: next }));
    }
  }, []);

  const connect = useCallback(
    (id: string) => {
      socketRef.current?.close();
      const ws = new WebSocket(`${WS_URL}/ws/runs/${id}`);
      ws.onmessage = (msg) => applyEvent(JSON.parse(msg.data));
      socketRef.current = ws;
    },
    [applyEvent],
  );

  const startRun = useCallback(
    async (workflowId: string, input: string) => {
      setStatuses({});
      setRunStatus("running");
      const res = await fetch(`${API_URL}/run/${workflowId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input }),
      });
      const data = await res.json();
      setRunId(data.run_id);
      connect(data.run_id);
      return data.run_id as string;
    },
    [connect],
  );

  useEffect(() => () => socketRef.current?.close(), []);

  return { statuses, runStatus, runId, startRun };
}
