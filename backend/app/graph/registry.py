"""Maps node types to their handler functions."""

from __future__ import annotations

from app.graph.state import NodeHandler
from app.nodes import approve, code_node, condition, email, http_node, llm, search

NODE_HANDLERS: dict[str, NodeHandler] = {
    "llm": llm.handle,
    "search": search.handle,
    "code": code_node.handle,
    "http": http_node.handle,
    "email": email.handle,
    "condition": condition.handle,
    "approve": approve.handle,
}

BRANCHING_TYPES = {"condition", "approve"}
