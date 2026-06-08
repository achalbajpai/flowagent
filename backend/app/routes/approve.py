"""Approve / deny endpoints that resume a paused run."""

from __future__ import annotations

from html import escape
from typing import Any

from fastapi import APIRouter, HTTPException
from fastapi.responses import HTMLResponse
from pydantic import BaseModel

from app.db import repo
from app.hitl.sign import verify_token
from app.logging_config import get_logger
from app.queue import broker
from app.settings import get_settings

log = get_logger("flowagent.routes.approve")
router = APIRouter()


class DecisionRequest(BaseModel):
    decision: str


@router.post("/runs/{run_id}/decision")
async def decide(run_id: str, body: DecisionRequest):
    decision = "approved" if body.decision == "approved" else "denied"
    run_graph = await repo.get_run_graph(run_id)
    if not run_graph:
        raise HTTPException(404, "Run not found")
    if run_graph["status"] != "paused":
        raise HTTPException(409, "This run is not waiting for approval.")
    if await repo.has_event(run_id, decision):
        raise HTTPException(409, "This decision was already recorded.")

    await repo.append_event(run_id, "", decision)
    await repo.set_run_status(run_id, "running")
    await broker.enqueue_resume(run_id, run_graph["graph"], decision)
    log.info("approve.resumed_inapp", run_id=run_id, decision=decision)
    return {"run_id": run_id, "decision": decision, "status": "running"}


_STYLE = """
:root {
  color-scheme: light dark;
  --bg: oklch(0.99 0.004 95);
  --surface: oklch(1 0 0);
  --fg: oklch(0.22 0.01 60);
  --fg-muted: oklch(0.55 0.01 60);
  --border: oklch(0.91 0.006 80);
  --border-strong: oklch(0.85 0.008 80);
  --grid: oklch(0.9 0.006 80);
  --accent: oklch(0.7 0.17 55);
  --accent-hover: oklch(0.66 0.18 52);
  --accent-fg: oklch(0.99 0.01 95);
  --ok: oklch(0.7 0.16 150);
  --err: oklch(0.62 0.21 25);
  --radius: 0.5rem;
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: oklch(0.17 0.008 60);
    --surface: oklch(0.21 0.008 60);
    --fg: oklch(0.93 0.005 80);
    --fg-muted: oklch(0.65 0.01 70);
    --border: oklch(0.3 0.008 70);
    --border-strong: oklch(0.38 0.01 70);
    --grid: oklch(0.28 0.008 70);
    --accent: oklch(0.74 0.16 58);
    --accent-hover: oklch(0.78 0.16 60);
    --accent-fg: oklch(0.18 0.01 60);
    --ok: oklch(0.72 0.16 152);
    --err: oklch(0.68 0.19 25);
  }
}
* { box-sizing: border-box; }
body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 2rem 1rem;
  background-color: var(--bg);
  background-image: radial-gradient(var(--grid) 0.0625rem, transparent 0.0625rem);
  background-size: 1.375rem 1.375rem;
  color: var(--fg);
  font-family: Satoshi, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  -webkit-font-smoothing: antialiased;
}
main { width: 100%; max-width: 34rem; }
svg {
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.brand {
  display: inline-flex;
  align-items: center;
  gap: 0.625rem;
  margin-bottom: 1.5rem;
  color: var(--fg);
  font-size: 1.1875rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  text-decoration: none;
}
.mark {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 1.75rem;
  height: 1.75rem;
  border-radius: var(--radius);
  background: var(--accent);
}
.mark span {
  width: 0.625rem;
  height: 0.625rem;
  border-radius: 0.1875rem;
  background: var(--accent-fg);
}
.frame {
  position: relative;
  padding: 2.5rem;
  border: 0.0625rem solid var(--border);
  background: var(--surface);
}
.corner {
  position: absolute;
  width: 0.625rem;
  height: 0.625rem;
  color: var(--border-strong);
  stroke-width: 1;
}
.tl { top: -0.3125rem; left: -0.3125rem; }
.tr { top: -0.3125rem; right: -0.3125rem; }
.bl { bottom: -0.3125rem; left: -0.3125rem; }
.br { bottom: -0.3125rem; right: -0.3125rem; }
.badge {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 3rem;
  height: 3rem;
  border-radius: 50%;
  color: var(--tone);
  background: color-mix(in oklch, var(--tone) 14%, transparent);
}
.badge svg { width: 1.5rem; height: 1.5rem; }
.kicker {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-top: 1.75rem;
  font-size: 0.75rem;
  font-weight: 500;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--fg-muted);
}
.kicker::before {
  content: "";
  width: 1.25rem;
  height: 0.0625rem;
  background: var(--accent);
}
h1 {
  margin: 0.75rem 0 0;
  font-size: 2.25rem;
  font-weight: 700;
  line-height: 1.15;
  letter-spacing: -0.02em;
}
p {
  margin: 0.75rem 0 0;
  font-size: 1.125rem;
  line-height: 1.6;
  color: var(--fg-muted);
  text-wrap: pretty;
}
strong { font-weight: 700; color: var(--fg); }
.button {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  height: 2.75rem;
  margin-top: 2rem;
  padding: 0 1.25rem;
  border-radius: var(--radius);
  background: var(--accent);
  color: var(--accent-fg);
  font-size: 1rem;
  font-weight: 500;
  text-decoration: none;
  box-shadow: 0 0.5rem 1.5rem -0.75rem var(--accent);
  transition: background-color 0.15s;
}
.button:hover { background: var(--accent-hover); }
.button svg { width: 1rem; height: 1rem; }
"""

_CORNERS = "".join(
    f'<svg class="corner {pos}" viewBox="0 0 10 10" aria-hidden="true">'
    '<path d="M5 0V10M0 5H10"/></svg>'
    for pos in ("tl", "tr", "bl", "br")
)

_OUTCOMES = {
    "approved": ("--ok", '<path d="M20 6 9 17l-5-5"/>'),
    "denied": ("--err", '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>'),
    "handled": (
        "--fg-muted",
        '<path d="M18 6 7 17l-5-5"/><path d="m22 10-7.5 7.5L13 16"/>',
    ),
    "invalid": ("--err", '<path d="M12 5v9"/><path d="M12 19h.01"/>'),
}


def _page(
    title: str,
    body: str,
    outcome: str,
    run_graph: dict[str, Any] | None = None,
    status_code: int = 200,
) -> HTMLResponse:
    app_url = get_settings().app_base_url
    if run_graph:
        href, label = f"{app_url}/app/{run_graph['workflow_id']}", "Open workflow"
    else:
        href, label = f"{app_url}/app", "Open FlowAgent"
    tone, glyph = _OUTCOMES[outcome]
    return HTMLResponse(
        f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} · FlowAgent</title>
<style>{_STYLE}</style>
</head>
<body>
<main>
<a class="brand" href="{escape(app_url)}/app"><span class="mark"><span></span></span>flowagent</a>
<section class="frame">
{_CORNERS}
<span class="badge" style="--tone: var({tone})"><svg viewBox="0 0 24 24" aria-hidden="true">{glyph}</svg></span>
<span class="kicker">Human approve</span>
<h1>{title}</h1>
<p>{body}</p>
<a class="button" href="{escape(href)}">{label}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg></a>
</section>
</main>
</body>
</html>""",
        status_code=status_code,
    )


@router.get("/approve/{token}")
async def approve(token: str):
    verified = verify_token(token)
    if not verified:
        return _page(
            "Link expired or invalid",
            "Approval links expire after the timeout set on the Human approve step.",
            "invalid",
            status_code=403,
        )
    run_id, decision = verified

    run_graph = await repo.get_run_graph(run_id)
    if not run_graph:
        return _page(
            "Run not found", "This run no longer exists.", "invalid", status_code=404
        )
    name = f"<strong>{escape(run_graph['name'])}</strong>"
    if run_graph["status"] != "paused":
        return _page(
            "Already handled",
            f"{name} is no longer waiting for approval.",
            "handled",
            run_graph,
        )
    if await repo.has_event(run_id, decision):
        return _page(
            "Already handled",
            f"This decision was already recorded for {name}.",
            "handled",
            run_graph,
        )

    await repo.append_event(run_id, "", decision)
    await repo.set_run_status(run_id, "running")
    await broker.enqueue_resume(run_id, run_graph["graph"], decision)
    log.info("approve.resumed", run_id=run_id, decision=decision)

    if decision == "approved":
        return _page(
            "Approved",
            f"{name} will continue from where it paused.",
            "approved",
            run_graph,
        )
    return _page(
        "Denied", f"{name} will continue on its false branch.", "denied", run_graph
    )
