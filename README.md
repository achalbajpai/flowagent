# FlowAgent

Visual AI workflow builder. Drag nodes onto a canvas - LLM, web search, sandboxed Python, HTTP, email, condition, human-approve - connect them, configure each in a sidebar, and hit **Run**. A WebSocket streams live execution status to the canvas (gray → blue → green/red). Every saved workflow is automatically exposed as an MCP tool, so an assistant like Claude Desktop can trigger it by name.

## Highlights

- **Dynamic graph builder** - a visual canvas (React Flow) is translated into an executable [LangGraph](https://langchain-ai.github.io/langgraph/) state machine at runtime.
- **Live execution** - node status streams to the canvas over a WebSocket; the run log and event history are persisted to Postgres.
- **MCP auto-registration** - a background poller registers one MCP tool per saved workflow; calling it runs the workflow and returns the result.
- **Human-in-the-loop** - an approve node pauses the graph, emails an HMAC-signed approve/deny link, and resumes from a checkpoint on click. Links are single-use and expiring.

## Architecture

Three services in a pnpm + uv monorepo:

| Service | Path | Port | Stack |
|---|---|---|---|
| Web | `web/` | 3000 | Next.js 16 · React Flow 12 · Tailwind v4 · Drizzle · Better Auth |
| Engine | `backend/` | 8000 | FastAPI · LangGraph 1.2 · LiteLLM · asyncpg |
| MCP | `mcp/` | 8001 | FastMCP 3.4 |

The web app owns the schema (Drizzle migrations) and writes workflows to Postgres. The engine reads workflow JSON, builds and runs the graph, and streams events. The MCP server polls the same database and exposes each workflow as a tool that calls the engine.

```
canvas (web) ──save──▶ Postgres ──poll──▶ MCP server ──/run──▶ engine
                          ▲                                       │
                          └────────── run + events ◀── WebSocket ─┘
```

## Nodes

| Node | Does | Key config |
|---|---|---|
| LLM | Calls Claude via LiteLLM | system prompt, prompt template, temperature |
| Search | Web search via Tavily | query template, max results |
| Code | Runs Python in a subprocess with a timeout | code, timeout |
| HTTP | Outbound request with an SSRF guard | method, URL, headers, body |
| Email | Sends mail via Resend | to, subject, body |
| Condition | Branches on a safe Python expression | expression |
| Human approve | Pauses for email approval | approver, message, timeout |

Templates interpolate `{{var}}` from upstream node outputs.

## Run locally

```bash
# one-time: enable pnpm if you don't have it
corepack enable --install-directory ~/.corepack-bin pnpm

pnpm install
(cd backend && uv sync) && (cd mcp && uv sync)

cp .env.example .env          # fill DATABASE_URL + ANTHROPIC_API_KEY
pnpm db:up                    # local Postgres via docker compose
pnpm db:migrate               # apply the schema
pnpm dev                      # web + engine + mcp together
```

Only `DATABASE_URL` and `ANTHROPIC_API_KEY` are required. Missing keys degrade gracefully: no `REDIS_URL` uses an in-memory checkpointer, and missing Tavily/Resend keys return a labeled mock instead of failing the run.

Open <http://localhost:3000>, sign up, create a workflow, and run it.

### Connect to Claude Desktop

Add to `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "flowagent": { "url": "http://localhost:8001/mcp" }
  }
}
```

Saved workflows appear as `run_workflow_<slug>` tools.

## What I'd build next

- Containerized code sandbox (the current subprocess is timeout-bounded but not isolated).
- Parallel branches and fan-in joins.
- Per-run cost and token accounting.
