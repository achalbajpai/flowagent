"""Per-node retry with exponential backoff."""

from __future__ import annotations

import asyncio
from typing import Any, Awaitable, Callable

from langgraph.errors import GraphBubbleUp

from app.db import repo
from app.graph.state import GraphState
from app.logging_config import get_logger
from app.ws.manager import manager

log = get_logger("flowagent.retry")

Handler = Callable[[GraphState, dict[str, Any]], Awaitable[dict[str, Any]]]


async def run_with_retry(
    handler: Handler,
    state: GraphState,
    config: dict[str, Any],
    node_id: str,
) -> dict[str, Any]:
    max_retries = int(config.get("maxRetries", 0))
    backoff = float(config.get("backoffSeconds", 1))

    attempt = 0
    while True:
        try:
            return await handler(state, config)
        except GraphBubbleUp:
            raise
        except Exception as exc:
            if attempt >= max_retries:
                raise
            delay = backoff * (2**attempt)
            log.warning(
                "retry.node", node_id=node_id, attempt=attempt + 1, delay=delay, error=str(exc)
            )
            run_id = state.get("run_id")
            if run_id:
                payload = {
                    "kind": "retry",
                    "attempt": attempt + 1,
                    "error": str(exc),
                    "delay_s": delay,
                }
                await repo.append_event(run_id, node_id, "log", payload=payload)
                await manager.broadcast(
                    run_id, {"nodeId": node_id, "type": "log", "payload": payload}
                )
            await asyncio.sleep(delay)
            attempt += 1
