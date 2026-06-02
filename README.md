# flowagent

a visual builder for ai workflows. drag nodes onto a canvas (llm, search, code, http, email, condition, human-approve), wire them up, hit run, and watch each node light up live as it executes. every workflow you save becomes an mcp tool, so claude desktop can run it by name.

## what it does

- turns a react flow canvas into a real langgraph state machine at runtime
- streams node status to the canvas over a websocket while it runs
- registers each saved workflow as an mcp tool automatically
- pauses on a human-approve node, emails a signed approve/deny link, resumes from a checkpoint when you click

## how it's put together

three services in one repo:

- `web/` - next.js 16, react flow, tailwind v4, drizzle, better auth (port 3000)
- `backend/` - fastapi, langgraph, litellm (port 8000)
- `mcp/` - fastmcp server (port 8001)

the web app writes workflows to postgres. the backend reads them, builds the graph, runs it, and streams events. the mcp server polls the same db and exposes each workflow as a tool that calls the backend.

## nodes

| node | what it does |
|---|---|
| llm | calls claude via litellm |
| search | web search via tavily |
| code | runs python in a subprocess with a timeout |
| http | outbound request with an ssrf guard |
| email | sends mail via resend |
| condition | branches on a safe python expression |
| human approve | pauses for email approval |

`{{var}}` in any field pulls in output from an upstream node.

## running it

```bash
corepack enable --install-directory ~/.corepack-bin pnpm   # if you don't have pnpm

pnpm install
(cd backend && uv sync) && (cd mcp && uv sync)

cp .env.example .env          # set DATABASE_URL and ANTHROPIC_API_KEY
pnpm db:up                    # local postgres in docker
pnpm db:migrate
pnpm dev                      # all three services
```

only the db url and an anthropic key are needed. missing keys fall back gracefully: no redis means in-memory checkpoints, no tavily/resend key returns a labeled mock instead of failing the run.

then open localhost:3000, sign up, build a workflow, and run it.

### claude desktop

add this to `claude_desktop_config.json` and your saved workflows show up as `run_workflow_<slug>` tools:

```json
{ "mcpServers": { "flowagent": { "url": "http://localhost:8001/mcp" } } }
```

## next up

- a properly isolated code sandbox (the current one is just timeout-bounded)
- parallel branches and fan-in
- per-run token and cost tracking
