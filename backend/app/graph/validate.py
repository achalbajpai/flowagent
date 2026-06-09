from __future__ import annotations

from typing import Any

from pydantic import BaseModel, ValidationError

from app.graph.catalog import NODES


class InvalidGraph(Exception):
    def __init__(self, errors: list[str]) -> None:
        super().__init__("; ".join(errors))
        self.errors = errors


class Position(BaseModel):
    x: float
    y: float


class NodeData(BaseModel):
    label: str | None = None
    config: dict[str, Any] = {}
    disabled: bool | None = None
    colorLabel: str | None = None


class Node(BaseModel):
    id: str
    type: str
    position: Position
    data: NodeData


class Edge(BaseModel):
    id: str
    source: str
    target: str
    sourceHandle: str | None = None
    targetHandle: str | None = None


class Graph(BaseModel):
    nodes: list[Node]
    edges: list[Edge]


def parse_graph(raw: Any) -> dict[str, Any]:
    try:
        graph = Graph.model_validate(raw)
    except ValidationError as exc:
        raise InvalidGraph(
            [f"{'.'.join(map(str, e['loc']))}: {e['msg']}" for e in exc.errors()]
        ) from exc
    errors = _problems(graph)
    if errors:
        raise InvalidGraph(errors)
    return graph.model_dump(exclude_none=True)


def _problems(graph: Graph) -> list[str]:
    if not graph.nodes:
        return ["Add at least one node."]

    errors: list[str] = []
    ids = [node.id for node in graph.nodes]
    for node_id in sorted({i for i in ids if ids.count(i) > 1}):
        errors.append(f"Node id {node_id} is used more than once.")

    for node in graph.nodes:
        spec = NODES.get(node.type)
        if spec is None:
            errors.append(
                f"Node {node.id} has unknown type {node.type!r}. Use one of: {', '.join(NODES)}."
            )
            continue
        unknown = sorted(set(node.data.config) - set(spec["config"]))
        if unknown:
            errors.append(
                f"Node {node.id} ({node.type}) has unknown config keys {', '.join(unknown)}. "
                f"Allowed: {', '.join(spec['config'])}."
            )

    outgoing: dict[str, list[str]] = {node_id: [] for node_id in ids}
    targets: set[str] = set()
    for edge in graph.edges:
        if edge.source not in outgoing or edge.target not in outgoing:
            errors.append(f"Edge {edge.id} references a missing node.")
            continue
        outgoing[edge.source].append(edge.target)
        targets.add(edge.target)

    if all(node_id in targets for node_id in ids):
        errors.append("No entry node - every node has an incoming edge (cycle).")

    for node in graph.nodes:
        if node.type == "condition":
            handles = {edge.sourceHandle for edge in graph.edges if edge.source == node.id}
            if not {"true", "false"} <= handles:
                errors.append(f"Condition node {node.id} needs both a true and a false branch.")

    if _has_cycle(outgoing):
        errors.append("Graph contains a cycle.")
    return errors


def _has_cycle(outgoing: dict[str, list[str]]) -> bool:
    done: dict[str, bool] = {}

    def visit(node_id: str) -> bool:
        done[node_id] = False
        for target in outgoing[node_id]:
            if target in done and not done[target]:
                return True
            if target not in done and visit(target):
                return True
        done[node_id] = True
        return False

    return any(node_id not in done and visit(node_id) for node_id in outgoing)
