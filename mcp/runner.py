"""Triggers a workflow run on the backend and waits for it to finish."""

from __future__ import annotations

import asyncio
import json
from typing import Any

import httpx
from fastmcp.exceptions import ToolError

from settings import get_settings

TERMINAL = {"done", "error", "paused"}


async def call_backend(method: str, path: str, body: dict[str, Any] | None = None) -> Any:
    async with httpx.AsyncClient(base_url=get_settings().api_internal_url, timeout=120) as client:
        return _checked(await client.request(method, path, json=body))


def _checked(response: httpx.Response) -> Any:
    if response.is_error:
        try:
            detail = json.dumps(response.json().get("detail"))
        except ValueError:
            detail = response.text
        raise ToolError(f"FlowAgent API returned {response.status_code}: {detail}")
    return response.json()


async def run_workflow(workflow_id: str, user_id: str, input_text: str) -> str:
    return _format(await run_and_wait(workflow_id, user_id, input_text))


async def run_and_wait(
    workflow_id: str, user_id: str | None, input_text: str
) -> dict[str, Any]:
    base = get_settings().api_internal_url
    async with httpx.AsyncClient(timeout=30) as client:
        started = await client.post(
            f"{base}/run/{workflow_id}",
            json={"input": input_text, "user_id": user_id, "version": "published"},
        )
        run_id = _checked(started)["run_id"]

        for _ in range(120):
            await asyncio.sleep(1)
            status = (await client.get(f"{base}/runs/{run_id}")).json()
            if status["status"] in TERMINAL:
                return status
    return {"run_id": run_id, "status": "running"}


def _format(status: dict) -> str:
    if status["status"] == "running":
        return "Workflow timed out."
    if status["status"] == "error":
        return f"Workflow failed: {status.get('error')}"
    if status["status"] == "paused":
        return "Workflow paused - waiting for human approval."
    output = status.get("output") or {}
    return str(output.get("vars", output))
