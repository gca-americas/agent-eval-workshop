"""Hearth & Ribbon Visual Workbench — one server, one port.

    /                Visual-first React Workbench (web/dist)
    /api/code/...    Edit, validate, reset, & auto-fill workshop/ holes
    /api/world/...   10 friends, 200-item catalog, splits, prebaked GEPA & Side Quests
    /api/eval/...    Fast live ADK InMemoryRunner evals, judge calibration, release gate, live search
    /inspector/...   Mounted ADK 2.15.1 Dev UI (`adk web`) with instant reload on save

Run:
    .venv/bin/python -m uvicorn server.main:app --host 0.0.0.0 --port 4700
"""

from __future__ import annotations

import contextlib
import os
import pathlib
import sys

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.responses import FileResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles

ROOT = pathlib.Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

# Always prefer the repo's .env (written by ./setup_codelab.sh) over stale Cloud Shell env vars.
load_dotenv(ROOT / ".env", override=True)
if os.environ.get("GOOGLE_GENAI_USE_ENTERPRISE", "").lower() in ("1", "true"):
    os.environ["GOOGLE_GENAI_USE_VERTEXAI"] = "True"
    os.environ.pop("GOOGLE_API_KEY", None)
    os.environ.pop("GEMINI_API_KEY", None)

from server.api import code, eval_api, gift_dock, lab_api, prod_api, world  # noqa: E402
from server.services import reload as agent_reload  # noqa: E402

DIST = ROOT / "web" / "dist"


def build_inspector() -> FastAPI:
    """Mount ADK 2.15.1 dev UI + API under /inspector with live cache eviction."""
    from google.adk.cli import fast_api as adk_fast_api

    try:
        from google.adk.cli import dev_server as _home

        base = _home.DevServer
    except (ImportError, AttributeError):
        _home = adk_fast_api
        base = getattr(adk_fast_api, "ApiServer", None) or adk_fast_api.DevServer
    name = base.__name__

    class _CapturingServer(base):  # type: ignore[misc, valid-type]
        def __init__(self, *args, **kwargs):
            super().__init__(*args, **kwargs)
            agent_reload.handle.server = self

        async def get_runner_async(self, app_name: str):
            runner = await super().get_runner_async(app_name)
            agent_reload.note_runner(app_name, runner)
            return runner

    setattr(_home, name, _CapturingServer)
    return adk_fast_api.get_fast_api_app(
        agents_dir=str(ROOT),
        session_service_uri="memory://",
        allow_origins=["*"],
        web=True,
        url_prefix="/inspector",
        reload_agents=True,
    )


def create_app() -> FastAPI:
    inspector = build_inspector()

    @contextlib.asynccontextmanager
    async def lifespan(app: FastAPI):
        async with inspector.router.lifespan_context(inspector):
            yield

    app = FastAPI(title="Hearth & Ribbon Eval Workbench", lifespan=lifespan)

    @app.middleware("http")
    async def never_cache_api(request, call_next):
        response = await call_next(request)
        if request.url.path.startswith("/api"):
            response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate"
            response.headers["Pragma"] = "no-cache"
        return response

    app.include_router(code.router)
    app.include_router(world.router)
    app.include_router(eval_api.router)
    app.include_router(lab_api.router)
    app.include_router(prod_api.router)
    app.include_router(gift_dock.router)
    app.mount("/inspector", inspector)

    if (DIST / "index.html").exists():
        if (DIST / "assets").exists():
            app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")

        @app.get("/{path:path}", include_in_schema=False)
        async def spa(path: str):
            candidate = DIST / path
            if path and candidate.is_file():
                return FileResponse(candidate)
            return FileResponse(
                DIST / "index.html",
                headers={"Cache-Control": "no-cache, no-store, must-revalidate"},
            )
    else:

        @app.get("/", include_in_schema=False)
        async def no_build():
            return PlainTextResponse(
                "Hearth & Ribbon Workbench frontend not built yet.\n"
                "Run `cd web && npm install && npm run build`, then reload.\n"
                "API is live at /api/world/overview · ADK Inspector at /inspector/dev-ui/."
            )

    return app


app = create_app()
