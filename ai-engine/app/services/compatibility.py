"""호환성 점수 계산 (MVP 스켈레톤).

기획서 Step 4 공식:
    score = 0.6 * jaccard(tags) + 0.4 * cosine(behavior_vector)

⚠️ MVP 는 규칙 기반. 임베딩/행동벡터 학습 및 중복 알림 방지 로직은 Step 4 에서 고도화한다.
"""
from __future__ import annotations

import numpy as np

from app.config import settings
from app.models import AiUserProfile, CompatibilityResult


def jaccard_similarity(a: list[str], b: list[str]) -> float:
    """태그 집합 자카드 유사도 (0~1)."""
    set_a, set_b = set(a), set(b)
    union = set_a | set_b
    if not union:
        return 0.0
    return len(set_a & set_b) / len(union)


def cosine_similarity(a: list[float], b: list[float]) -> float:
    """행동 벡터 코사인 유사도. 길이 불일치/영벡터는 0.0 으로 처리."""
    if not a or not b or len(a) != len(b):
        return 0.0
    va, vb = np.asarray(a, dtype=float), np.asarray(b, dtype=float)
    norm_a, norm_b = float(np.linalg.norm(va)), float(np.linalg.norm(vb))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    return float(np.dot(va, vb) / (norm_a * norm_b))


def extract_common_tags(a: list[str], b: list[str]) -> list[str]:
    """알림 힌트용 공통 태그 (a 의 순서 유지, 최대 COMMON_TAGS_MAX 개)."""
    set_b = set(b)
    common = [t for t in a if t in set_b]
    return common[: settings.common_tags_max]


def compute_compatibility(
    user_a: AiUserProfile, user_b: AiUserProfile
) -> CompatibilityResult:
    tag_score = jaccard_similarity(user_a.tags, user_b.tags)

    has_behavior = len(user_a.behavior_vector) > 0 and len(user_b.behavior_vector) > 0
    if has_behavior:
        behavior_score = cosine_similarity(user_a.behavior_vector, user_b.behavior_vector)
        raw = settings.tag_weight * tag_score + settings.behavior_weight * behavior_score
    else:
        # MVP: 행동 벡터가 없으면 태그 유사도만으로 점수 산정 (규칙 기반).
        raw = tag_score

    score = max(0.0, min(1.0, raw))  # [0,1] 클램프

    return CompatibilityResult(
        score=round(score, 4),
        common_tags=extract_common_tags(user_a.tags, user_b.tags),
        is_match_candidate=score >= settings.compatibility_threshold,
    )
