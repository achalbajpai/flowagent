"""Shared helpers for node handlers."""

from __future__ import annotations

from typing import Any

from app.graph.state import GraphState, render_template, resolve_value


def _namespace(state: GraphState) -> dict[str, Any]:
    return {"input": state.get("input", ""), **state.get("vars", {})}


def resolve(template: str, state: GraphState) -> str:
    return render_template(template, _namespace(state))


def resolve_structured(template: str, state: GraphState) -> Any:
    return resolve_value(template, _namespace(state))


def write_output(config: dict[str, Any], value: Any) -> dict[str, Any]:
    output_var = config.get("outputVar")
    vars_update = {output_var: value} if output_var else {}
    return {"vars": vars_update}
