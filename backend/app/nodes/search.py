"""Search node - web search via Tavily."""

from __future__ import annotations

from typing import Any

from app.graph.state import GraphState
from app.logging_config import get_logger
from app.nodes.base import resolve, write_output
from app.settings import get_settings

log = get_logger("flowagent.node.search")


async def handle(state: GraphState, config: dict[str, Any]) -> dict[str, Any]:
    settings = get_settings()
    query = resolve(config.get("queryTemplate", "{{input}}"), state)
    max_results = config.get("maxResults", 5)

    if not settings.search_enabled:
        log.warning("search.no_api_key")
        return write_output(
            config, f"[mock search results for: {query}] (set TAVILY_API_KEY)"
        )

    from tavily import AsyncTavilyClient

    client = AsyncTavilyClient(api_key=settings.tavily_api_key)
    result = await client.search(
        query,
        max_results=max_results,
        search_depth=config.get("searchDepth", "basic"),
    )
    summaries = [
        f"- {item['title']}: {item['content']}" for item in result.get("results", [])
    ]
    log.info("search.done", results=len(summaries))
    return write_output(config, "\n".join(summaries))
