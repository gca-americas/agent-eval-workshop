"""Publish picked gifts from GiftStudio to the shared Ribbon Village server with retries."""
from __future__ import annotations

import asyncio
from typing import Any

import httpx


async def publish_gift(
    village_url: str,
    event_code: str,
    payload: dict[str, Any],
    attempts: int = 3,
) -> dict[str, Any]:
    base = village_url.strip().rstrip("/")
    if not base:
        raise RuntimeError("VILLAGE_URL is not configured on GiftStudio.")
    code = (event_code or "annielive").strip().lower()
    endpoint = f"{base}/api/events/{code}/gifts"

    last_err: Exception | None = None
    async with httpx.AsyncClient(timeout=20.0) as client:
        for attempt in range(attempts):
            try:
                resp = await client.post(endpoint, json=payload)
                if resp.status_code >= 500 and attempt < attempts - 1:
                    await asyncio.sleep(0.5 * (attempt + 1))
                    continue
                if resp.status_code >= 400:
                    detail = resp.text[:240]
                    try:
                        detail = str(resp.json().get("detail", detail))
                    except Exception:
                        pass
                    raise RuntimeError(f"Ribbon Village returned HTTP {resp.status_code}: {detail}")
                data = resp.json()
                tree_path = data.get("tree_url") or f"/e/{code}/tree?g={data.get('id', '')}"
                watch_path = data.get("watch_url") or f"/e/{code}?g={data.get('id', '')}"
                return {
                    "gift": data,
                    "tree_url": f"{base}{tree_path}" if tree_path.startswith("/") else tree_path,
                    "watch_url": f"{base}{watch_path}" if watch_path.startswith("/") else watch_path,
                    "village_url": base,
                    "event_code": code,
                }
            except httpx.HTTPError as e:
                last_err = e
                if attempt < attempts - 1:
                    await asyncio.sleep(0.6 * (attempt + 1))
                    continue
    raise RuntimeError(f"Could not reach Ribbon Village at {endpoint}: {last_err}")
