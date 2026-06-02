"""LLM node - calls Claude via LiteLLM."""

from __future__ import annotations

from typing import Any

import litellm

from app.graph.state import GraphState
from app.logging_config import get_logger
from app.nodes.base import resolve, write_output
from app.settings import get_settings

log = get_logger("flowagent.node.llm")

MODEL = "anthropic/claude-sonnet-4-6"


async def handle(state: GraphState, config: dict[str, Any]) -> dict[str, Any]:
    settings = get_settings()
    prompt = resolve(config.get("promptTemplate", "{{input}}"), state)

    if not settings.anthropic_api_key:
        log.warning("llm.no_api_key")
        return write_output(config, f"[mock LLM response to: {prompt[:80]}]")

    try:
        response = await litellm.acompletion(
            model=MODEL,
            api_key=settings.anthropic_api_key,
            messages=[
                {"role": "system", "content": config.get("systemPrompt", "")},
                {"role": "user", "content": prompt},
            ],
            temperature=config.get("temperature", 0.7),
            max_tokens=config.get("maxTokens", 1024),
        )
    except Exception as exc:
        log.warning("llm.failed", error=str(exc))
        return write_output(config, f"[LLM unavailable: {exc}]")

    text = response.choices[0].message.content or ""
    log.info("llm.done", chars=len(text))
    return write_output(config, text)
