"""FlowAgent execution-engine FastAPI app."""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.logging_config import configure_logging, get_logger
from app.routes.approve import router as approve_router
from app.routes.replay import router as replay_router
from app.routes.run import router as run_router
from app.routes.runs_extra import router as runs_extra_router
from app.settings import get_settings

configure_logging()
log = get_logger("flowagent.backend")


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    log.info(
        "backend.startup",
        checkpointer="redis" if settings.use_redis_checkpointer else "memory",
        search_enabled=settings.search_enabled,
        email_enabled=settings.email_enabled,
    )
    yield
    log.info("backend.shutdown")


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(title="FlowAgent Engine", version="0.1.0", lifespan=lifespan)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/health")
    async def health() -> dict[str, object]:
        return {
            "ok": True,
            "service": "backend",
            "checkpointer": "redis" if settings.use_redis_checkpointer else "memory",
        }

    app.include_router(run_router)
    app.include_router(approve_router)
    app.include_router(replay_router)
    app.include_router(runs_extra_router)
    return app


app = create_app()
