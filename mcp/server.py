"""FlowAgent MCP server. Exposes saved workflows as MCP tools over HTTP transport."""

from __future__ import annotations

import asyncio
import json
import os
from contextlib import asynccontextmanager
from typing import Any

from fastmcp import FastMCP

from poller import _tool_name, poll_loop
from runner import call_backend, run_and_wait, run_workflow


@asynccontextmanager
async def lifespan(mcp: FastMCP):
    task = asyncio.create_task(poll_loop(mcp))
    try:
        yield
    finally:
        task.cancel()


mcp = FastMCP("flowagent", lifespan=lifespan, on_duplicate="replace")


@mcp.tool
def ping() -> str:
    """Health check - returns 'pong' to confirm the server is up."""
    return "pong"


@mcp.resource("health://status")
async def health() -> str:
    """Reports MCP server health for clients to query before calling tools."""
    tools = await mcp.list_tools()
    return json.dumps({"status": "ok", "tools": len(tools)})


@mcp.tool
async def run_workflows_batch(workflow_id: str, user_id: str, inputs: list[str]) -> str:
    """Runs a workflow once per input and returns all results."""
    results = await asyncio.gather(
        *(run_workflow(workflow_id, user_id, item) for item in inputs)
    )
    return json.dumps(results)


@mcp.tool
async def node_catalog() -> dict[str, Any]:
    """Lists the node types a FlowAgent workflow can use: what each one does and its config keys with their defaults, plus the rules a graph follows. Read it before writing a graph for create_workflow or update_workflow."""
    return await call_backend("GET", "/nodes")


@mcp.tool
async def create_workflow(
    name: str, description: str, graph: dict[str, Any] | None = None
) -> dict[str, Any]:
    """Creates a FlowAgent workflow and publishes it, so it also becomes its own run_workflow_<slug> tool. Leave graph out to have FlowAgent design the graph from the description. The description is also what other agents see for that tool. Returns the workflow id, slug, tool name and the saved graph. Test it next with run_workflow."""
    created = await call_backend(
        "POST", "/workflows", {"name": name, "description": description, "graph": graph}
    )
    return {**created, "tool": _tool_name(created["slug"])}


@mcp.tool
async def update_workflow(workflow_id: str, graph: dict[str, Any]) -> dict[str, Any]:
    """Replaces the whole graph of one of your workflows and publishes it. Use it to fix a workflow after run_workflow shows a node that failed or produced the wrong thing."""
    return await call_backend("PUT", f"/workflows/{workflow_id}", {"graph": graph})


@mcp.tool(name="run_workflow")
async def run_published_workflow(workflow_id: str, input: str = "") -> dict[str, Any]:
    """Runs the published version of a workflow and waits up to 2 minutes. Returns the status, the output, the error, and for each node what it wrote or the error it raised."""
    return await run_and_wait(workflow_id, None, input)


if __name__ == "__main__":
    host = os.environ.get("MCP_HOST", "127.0.0.1")
    port = int(os.environ.get("MCP_PORT", "8001"))
    mcp.run(transport="http", host=host, port=port)
