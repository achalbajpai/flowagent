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
            config,
            {"text": f"[mock search results for: {query}] (set TAVILY_API_KEY)", "results": []},
        )

    from tavily import AsyncTavilyClient

    try:
        client = AsyncTavilyClient(api_key=settings.tavily_api_key)
        result = await client.search(
            query,
            max_results=max_results,
            search_depth=config.get("searchDepth", "basic"),
        )
    except Exception as exc:
        log.warning("search.failed", error=str(exc))
        return write_output(config, {"text": f"[search unavailable: {exc}]", "results": []})

    results = result.get("results", [])
    text = "\n".join(f"- {item['title']}: {item['content']}" for item in results)
    log.info("search.done", results=len(results))
    return write_output(config, {"text": text, "results": results})
