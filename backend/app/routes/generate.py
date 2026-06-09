"""Generates a workflow graph from a natural-language description via Claude."""

from __future__ import annotations

import json
from typing import Any

import litellm
from fastapi import APIRouter
from pydantic import BaseModel

from app.graph.catalog import NODES, RULES
from app.logging_config import get_logger
from app.settings import get_settings

log = get_logger("flowagent.routes.generate")
router = APIRouter()

_SYSTEM = """You design FlowAgent workflow graphs. Output ONLY valid JSON with this shape:
{"nodes":[{"id":"n1","type":"<type>","position":{"x":0,"y":0},"data":{"config":{...}}}],"edges":[{"id":"e1","source":"n1","target":"n2"}]}
%s
Node types, with what each does and its config keys and defaults: %s
Lay nodes left to right (x increments of 280). Keep it minimal and runnable.
Every edge leaving a condition or approve node must set "sourceHandle" to "true" or "false": "true" is the expression passing or the approval being granted, "false" is the other path.""" % (
    "\n".join(RULES),
    json.dumps(NODES),
)


class GenerateRequest(BaseModel):
    description: str


async def generate_graph(description: str) -> dict[str, Any]:
    llm = get_settings().llm
    if not llm.enabled:
        raise RuntimeError("no_api_key")
    response = await litellm.acompletion(
        model=llm.model,
        api_key=llm.api_key,
        messages=[
            {"role": "system", "content": _SYSTEM},
            {"role": "user", "content": description},
        ],
        temperature=0,
        max_tokens=2000,
    )
    text = response.choices[0].message.content or "{}"
    start = text.find("{")
    end = text.rfind("}")
    graph = json.loads(text[start : end + 1])
    log.info("generate.done", nodes=len(graph.get("nodes", [])))
    return graph


@router.post("/generate")
async def generate(body: GenerateRequest):
    try:
        return {"graph": await generate_graph(body.description)}
    except Exception as exc:
        log.warning("generate.failed", error=str(exc))
        return {"graph": {"nodes": [], "edges": []}, "error": str(exc)}
