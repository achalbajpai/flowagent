"""Shared graph state and the node-handler contract."""

from __future__ import annotations

import re
from typing import Annotated, Any, Awaitable, Callable, TypedDict

_TEMPLATE = re.compile(r"\{\{\s*([\w.]+)\s*\}\}")


def _merge_vars(left: dict[str, Any], right: dict[str, Any]) -> dict[str, Any]:
    return {**left, **right}


class GraphState(TypedDict, total=False):
    input: str
    vars: Annotated[dict[str, Any], _merge_vars]
    run_id: str
    branch: str


def render_template(template: str, variables: dict[str, Any]) -> str:
    def replace(match: re.Match[str]) -> str:
        key = match.group(1)
        return str(variables.get(key, match.group(0)))

    return _TEMPLATE.sub(replace, template)


NodeHandler = Callable[[GraphState, dict[str, Any]], Awaitable[dict[str, Any]]]
