from __future__ import annotations

from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.db import repo
from app.graph.catalog import NODES, RULES
from app.graph.validate import InvalidGraph, parse_graph
from app.logging_config import get_logger
from app.routes.generate import generate_graph
from app.settings import get_settings

log = get_logger("flowagent.routes.workflows")
router = APIRouter()


class CreateWorkflow(BaseModel):
    name: str
    description: str
    graph: dict[str, Any] | None = None


class UpdateWorkflow(BaseModel):
    graph: dict[str, Any]


@router.get("/nodes")
async def node_catalog():
    return {"rules": RULES, "nodes": NODES}


@router.post("/workflows")
async def create_workflow(body: CreateWorkflow):
    owner = await _owner()
    raw = body.graph
    if raw is None:
        try:
            raw = await generate_graph(body.description)
        except Exception as exc:
            raise HTTPException(502, f"Could not generate a graph: {exc}") from exc
    graph = _checked(raw)
    created = await repo.create_published_workflow(owner, body.name, body.description, graph)
    log.info("workflow.created", workflow_id=created["workflow_id"], slug=created["slug"])
    return {**created, "graph": graph}


@router.put("/workflows/{workflow_id}")
async def update_workflow(workflow_id: str, body: UpdateWorkflow):
    owner = await _owner()
    workflow = await repo.load_workflow(workflow_id)
    if not workflow:
        raise HTTPException(404, "Workflow not found")
    if workflow["user_id"] != owner:
        raise HTTPException(403, "Not your workflow")
    graph = _checked(body.graph)
    await repo.publish_graph(workflow_id, graph)
    log.info("workflow.updated", workflow_id=workflow_id)
    return {"workflow_id": workflow_id, "slug": workflow["slug"], "graph": graph}


async def _owner() -> str:
    email = get_settings().mcp_owner_email
    if not email:
        raise HTTPException(403, "Set MCP_OWNER_EMAIL to turn on creating workflows over MCP.")
    user_id = await repo.user_id_by_email(email)
    if user_id is None:
        raise HTTPException(403, f"No FlowAgent user signs in with {email}.")
    return user_id


def _checked(raw: Any) -> dict[str, Any]:
    try:
        return parse_graph(raw)
    except InvalidGraph as exc:
        raise HTTPException(422, {"errors": exc.errors, "graph": raw}) from exc
