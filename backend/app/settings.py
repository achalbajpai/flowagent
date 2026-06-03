"""Typed application settings loaded from the repo-root `.env`."""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

_REPO_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=_REPO_ROOT / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    database_url: str = "postgresql://postgres:postgres@localhost:5432/flowagent"
    anthropic_api_key: str = ""

    tavily_api_key: str = ""
    resend_api_key: str = ""
    resend_from_email: str = "onboarding@resend.dev"
    openai_api_key: str = ""

    redis_url: str = ""

    queue_redis_url: str = "redis://localhost:6379"
    use_queue: bool = True

    sandbox_image: str = "python:3.12-alpine"

    hmac_secret: str = "change-me-dev-only"
    encryption_key: str = "change-me-dev-only-encryption"

    app_base_url: str = "http://localhost:3000"
    api_base_url: str = "http://localhost:8000"
    cors_origins: str = "http://localhost:3000"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def use_redis_checkpointer(self) -> bool:
        return bool(self.redis_url)

    @property
    def search_enabled(self) -> bool:
        return bool(self.tavily_api_key)

    @property
    def email_enabled(self) -> bool:
        return bool(self.resend_api_key)


@lru_cache
def get_settings() -> Settings:
    return Settings()
