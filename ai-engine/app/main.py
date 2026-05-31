"""FastAPI 진입점.  실행: uvicorn app.main:app --reload --port 8000"""
from __future__ import annotations

from fastapi import FastAPI

from app.config import settings
from app.models import (
    BatchCompatibilityRequest,
    CompatibilityRequest,
    CompatibilityResult,
)
from app.services.compatibility import compute_compatibility

app = FastAPI(title=settings.app_name, version="0.1.0")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": settings.app_name}


@app.post("/compatibility", response_model=CompatibilityResult)
def compatibility(req: CompatibilityRequest) -> CompatibilityResult:
    """두 유저 호환성 점수 계산."""
    return compute_compatibility(req.user_a, req.user_b)


@app.post("/compatibility/batch", response_model=list[CompatibilityResult])
def compatibility_batch(req: BatchCompatibilityRequest) -> list[CompatibilityResult]:
    """다수 쌍 일괄 평가 (서버 주기 배치 매칭 잡 용)."""
    return [compute_compatibility(p.user_a, p.user_b) for p in req.pairs]
