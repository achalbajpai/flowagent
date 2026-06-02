"""Data-access layer for workflows, runs, and run events."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import insert, select, update

from app.db.client import get_engine
from app.db.tables import run_events, runs, workflows
from app.graph.migrate import migrate_graph


def _now() -> datetime:
    return datetime.now(timezone.utc)


async def load_workflow(workflow_id: str) -> dict[str, Any] | None:
    stmt = select(workflows).where(workflows.c.id == uuid.UUID(workflow_id))
    async with get_engine().connect() as conn:
        row = (await conn.execute(stmt)).mappings().first()
    if not row:
        return None

    record = dict(row)
    graph, version = migrate_graph(record["graph"], record.get("schema_version", 1))
    record["graph"] = graph
    record["schema_version"] = version
    return record


async def create_run(workflow_id: str, user_id: str, input_value: Any) -> str:
    run_id = uuid.uuid4()
    stmt = insert(runs).values(
        id=run_id,
        workflow_id=uuid.UUID(workflow_id),
        user_id=user_id,
        status="running",
        input=input_value,
        started_at=_now(),
    )
    async with get_engine().begin() as conn:
        await conn.execute(stmt)
    return str(run_id)


async def set_run_status(
    run_id: str,
    status: str,
    *,
    output: Any | None = None,
    error: str | None = None,
) -> None:
    values: dict[str, Any] = {"status": status}
    if output is not None:
        values["output"] = output
    if error is not None:
        values["error"] = error
    if status in ("done", "error"):
        values["finished_at"] = _now()

    stmt = update(runs).where(runs.c.id == uuid.UUID(run_id)).values(**values)
    async with get_engine().begin() as conn:
        await conn.execute(stmt)


async def append_event(
    run_id: str,
    node_id: str,
    event_type: str,
    *,
    payload: Any | None = None,
    duration_ms: int | None = None,
) -> None:
    stmt = insert(run_events).values(
        id=uuid.uuid4(),
        run_id=uuid.UUID(run_id),
        node_id=node_id,
        type=event_type,
        payload=payload,
        duration_ms=duration_ms,
        created_at=_now(),
    )
    async with get_engine().begin() as conn:
        await conn.execute(stmt)


async def list_events(run_id: str) -> list[dict[str, Any]]:
    stmt = (
        select(run_events)
        .where(run_events.c.run_id == uuid.UUID(run_id))
        .order_by(run_events.c.created_at)
    )
    async with get_engine().connect() as conn:
        rows = (await conn.execute(stmt)).mappings().all()
    return [dict(r) for r in rows]


async def get_run(run_id: str) -> dict[str, Any] | None:
    stmt = select(runs).where(runs.c.id == uuid.UUID(run_id))
    async with get_engine().connect() as conn:
        row = (await conn.execute(stmt)).mappings().first()
    return dict(row) if row else None


async def get_run_graph(run_id: str) -> dict[str, Any] | None:
    stmt = (
        select(runs.c.status, workflows.c.graph)
        .join(workflows, runs.c.workflow_id == workflows.c.id)
        .where(runs.c.id == uuid.UUID(run_id))
    )
    async with get_engine().connect() as conn:
        row = (await conn.execute(stmt)).mappings().first()
    return dict(row) if row else None


async def has_event(run_id: str, event_type: str) -> bool:
    stmt = select(run_events.c.id).where(
        run_events.c.run_id == uuid.UUID(run_id),
        run_events.c.type == event_type,
    )
    async with get_engine().connect() as conn:
        return (await conn.execute(stmt)).first() is not None
