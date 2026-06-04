"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Play } from "lucide-react";
import { Kicker } from "@/components/brand/kicker";
import { Frame } from "@/components/brand/frame";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export function Playground({
  workflowId,
  name,
  toolName,
}: {
  workflowId: string;
  name: string;
  toolName: string;
}) {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  async function run() {
    setRunning(true);
    setOutput(null);
    try {
      const started = await fetch(`${API_URL}/run/${workflowId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input }),
      });
      const { run_id } = await started.json();
      for (let i = 0; i < 60; i++) {
        await new Promise((r) => setTimeout(r, 1000));
        const status = await (await fetch(`${API_URL}/runs/${run_id}`)).json();
        if (["done", "error", "paused"].includes(status.status)) {
          setOutput(JSON.stringify(status.output ?? status.error ?? status.status, null, 2));
          break;
        }
      }
    } catch (e) {
      setOutput(String(e));
    } finally {
      setRunning(false);
    }
  }

  return (
    <div>
      <Link
        href={`/app/${workflowId}`}
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-fg-muted hover:text-fg"
      >
        <ArrowLeft size={14} /> Back to canvas
      </Link>

      <Kicker>MCP Playground</Kicker>
      <h1 className="mt-2 text-2xl font-medium tracking-tight">{name}</h1>
      <p className="mt-1 font-mono text-xs text-fg-muted">{toolName}</p>

      <Frame className="mt-6 rounded-md p-5">
        <label className="block">
          <span className="mb-1 block text-xs text-fg-muted">input</span>
          <Input value={input} onChange={(e) => setInput(e.target.value)} />
        </label>
        <Button className="mt-4" size="sm" onClick={run} disabled={running}>
          <Play size={14} />
          {running ? "Running…" : "Run tool"}
        </Button>
      </Frame>

      {output !== null && (
        <pre className="mt-4 overflow-x-auto rounded-md border border-border bg-bg p-4 font-mono text-xs text-fg-muted">
          {output}
        </pre>
      )}
    </div>
  );
}
