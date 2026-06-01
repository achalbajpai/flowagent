"""Code node - runs Python in a subprocess with a timeout.

Not a true security sandbox: the subprocess has no network namespace or syscall
filtering. For production this should move to a container or hosted sandbox.
"""

from __future__ import annotations

import asyncio
from typing import Any

from app.graph.state import GraphState
from app.logging_config import get_logger
from app.nodes.base import resolve, write_output

log = get_logger("flowagent.node.code")


async def handle(state: GraphState, config: dict[str, Any]) -> dict[str, Any]:
    code = resolve(config.get("code", ""), state)
    timeout = config.get("timeoutSec", 10)

    proc = await asyncio.create_subprocess_exec(
        "python",
        "-I",
        "-c",
        code,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE,
    )
    try:
        stdout, stderr = await asyncio.wait_for(proc.communicate(), timeout=timeout)
    except asyncio.TimeoutError:
        proc.kill()
        log.warning("code.timeout", timeout=timeout)
        return write_output(config, f"[error] timed out after {timeout}s")

    output = stdout.decode().strip() or stderr.decode().strip()
    log.info("code.done", exit=proc.returncode)
    return write_output(config, output)
