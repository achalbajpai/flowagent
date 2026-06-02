"""FlowAgent MCP server. Exposes saved workflows as MCP tools over HTTP transport."""

from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager

from fastmcp import FastMCP

from poller import poll_loop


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


if __name__ == "__main__":
    mcp.run(transport="http", host="127.0.0.1", port=8001)
