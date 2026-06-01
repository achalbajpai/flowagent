"""Shared helpers for node handlers."""

from __future__ import annotations

from typing import Any

from app.graph.state import GraphState, render_template


def resolve(template: str, state: GraphState) -> str:
    variables = {"input": state.get("input", ""), **state.get("vars", {})}
    return render_template(template, variables)


def write_output(config: dict[str, Any], value: Any) -> dict[str, Any]:
    output_var = config.get("outputVar")
    vars_update = {output_var: value} if output_var else {}
    return {"vars": vars_update}
