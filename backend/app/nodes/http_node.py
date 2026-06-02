"""HTTP node - makes an outbound request with an SSRF guard."""

from __future__ import annotations

import ipaddress
import json
import socket
from typing import Any
from urllib.parse import urlparse

import httpx

from app.graph.state import GraphState
from app.logging_config import get_logger
from app.nodes.base import resolve, write_output

log = get_logger("flowagent.node.http")


def _is_blocked_host(url: str) -> bool:
    host = urlparse(url).hostname
    if not host:
        return True
    try:
        resolved = socket.getaddrinfo(host, None)
    except socket.gaierror:
        return True
    for entry in resolved:
        ip = ipaddress.ip_address(entry[4][0])
        if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved:
            return True
    return False


async def handle(state: GraphState, config: dict[str, Any]) -> dict[str, Any]:
    url = resolve(config.get("urlTemplate", ""), state)
    if _is_blocked_host(url):
        log.warning("http.blocked", url=url)
        return write_output(config, "[error] request to private/internal host blocked")

    method = config.get("method", "GET")
    headers = json.loads(config.get("headers") or "{}")
    body = resolve(config.get("bodyTemplate", ""), state)

    try:
        async with httpx.AsyncClient(timeout=20) as client:
            response = await client.request(
                method,
                url,
                headers=headers,
                content=body or None,
            )
    except httpx.HTTPError as exc:
        log.warning("http.failed", error=str(exc))
        return write_output(config, f"[request failed: {exc}]")

    log.info("http.done", status=response.status_code)
    return write_output(config, response.text[:4000])
