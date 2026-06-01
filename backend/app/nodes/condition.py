"""Condition node - evaluates a safe boolean expression and routes to a branch."""

from __future__ import annotations

from typing import Any

from simpleeval import EvalWithCompoundTypes

from app.graph.state import GraphState
from app.logging_config import get_logger

log = get_logger("flowagent.node.condition")


def evaluate(expression: str, state: GraphState) -> bool:
    names = {"input": state.get("input", ""), **state.get("vars", {})}
    evaluator = EvalWithCompoundTypes(names=names)
    try:
        return bool(evaluator.eval(expression))
    except Exception as exc:
        log.warning("condition.error", error=str(exc))
        return False


async def handle(state: GraphState, config: dict[str, Any]) -> dict[str, Any]:
    result = evaluate(config.get("expression", "True"), state)
    branch = "true" if result else "false"
    log.info("condition.done", branch=branch)
    return {"branch": branch}
