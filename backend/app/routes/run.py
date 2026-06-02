"""Run + WebSocket endpoints."""

from __future__ import annotations

from fastapi import (
    APIRouter,
    BackgroundTasks,
    HTTPException,
    WebSocket,
    WebSocketDisconnect,
)
from pydantic import BaseModel

from app.db import repo
from app.graph import executor
from app.logging_config import get_logger
from app.ws.manager import manager

log = get_logger("flowagent.routes.run")
router = APIRouter()


class RunRequest(BaseModel):
    input: str = ""
    user_id: str | None = None


@router.post("/run/{workflow_id}")
async def start_run(
    workflow_id: str, body: RunRequest, background_tasks: BackgroundTasks
):
    workflow = await repo.load_workflow(workflow_id)
    if not workflow:
        raise HTTPException(404, "Workflow not found")
    if body.user_id and workflow["user_id"] != body.user_id:
        raise HTTPException(403, "Not your workflow")

    run_id = await repo.create_run(workflow_id, workflow["user_id"], {"input": body.input})
    background_tasks.add_task(
        executor.start_run, run_id, workflow["graph"], body.input
    )
    log.info("run.started", run_id=run_id, workflow_id=workflow_id)
    return {"run_id": run_id, "status": "running"}


@router.get("/runs/{run_id}")
async def get_run(run_id: str):
    run = await repo.get_run(run_id)
    if not run:
        raise HTTPException(404, "Run not found")
    return {
        "run_id": run_id,
        "status": run["status"],
        "output": run["output"],
        "error": run["error"],
    }


@router.websocket("/ws/runs/{run_id}")
async def run_socket(websocket: WebSocket, run_id: str):
    await manager.connect(run_id, websocket)
    try:
        for event in await repo.list_events(run_id):
            await websocket.send_json(
                {
                    "nodeId": event["node_id"],
                    "type": event["type"],
                    "payload": event["payload"],
                    "replay": True,
                }
            )
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        await manager.disconnect(run_id, websocket)
