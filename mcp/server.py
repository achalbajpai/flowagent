"""FlowAgent MCP server. Exposes saved workflows as MCP tools over HTTP transport."""

from __future__ import annotations

from fastmcp import FastMCP

mcp = FastMCP("flowagent")


@mcp.tool
def ping() -> str:
    """Health check - returns 'pong' to confirm the server is up."""
    return "pong"


if __name__ == "__main__":
    mcp.run(transport="http", host="127.0.0.1", port=8001)
