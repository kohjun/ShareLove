"""환경 설정 (pydantic-settings). .env 에서 로드하며 기본값을 가진다."""
from __future__ import annotations

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", extra="ignore"
    )

    app_name: str = "sharelove-ai-engine"
    host: str = "0.0.0.0"
    port: int = 8000

    # 호환성 스코어링 파라미터 — shared/constants.ts 와 동일 값 유지
    compatibility_threshold: float = 0.65
    tag_weight: float = 0.6
    behavior_weight: float = 0.4
    common_tags_max: int = 5


settings = Settings()
