"""요청/응답 스키마 — shared/types/ai.ts 와 1:1 (camelCase 와이어 포맷)."""
from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field


class AiUserProfile(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    user_id: str = Field(alias="userId")
    tags: list[str] = Field(default_factory=list)
    behavior_vector: list[float] = Field(default_factory=list, alias="behaviorVector")


class CompatibilityRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    user_a: AiUserProfile = Field(alias="userA")
    user_b: AiUserProfile = Field(alias="userB")


class BatchCompatibilityRequest(BaseModel):
    """배치 매칭 잡(server)이 다수 쌍을 한 번에 평가."""

    pairs: list[CompatibilityRequest] = Field(default_factory=list)


class CompatibilityResult(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    score: float
    common_tags: list[str] = Field(alias="commonTags")
    is_match_candidate: bool = Field(alias="isMatchCandidate")
