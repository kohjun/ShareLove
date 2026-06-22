"""호환성 스코어링 단위 테스트."""
from __future__ import annotations

from app.models import AiUserProfile
from app.services.compatibility import (
    compute_compatibility,
    cosine_similarity,
    extract_common_tags,
    jaccard_similarity,
)


def test_jaccard_basic() -> None:
    assert jaccard_similarity(["a", "b"], ["b", "c"]) == 1 / 3


def test_jaccard_empty() -> None:
    assert jaccard_similarity([], []) == 0.0


def test_cosine_identical() -> None:
    assert cosine_similarity([1.0, 0.0], [1.0, 0.0]) == 1.0


def test_cosine_zero_vector() -> None:
    assert cosine_similarity([0.0, 0.0], [1.0, 1.0]) == 0.0


def test_common_tags_limited() -> None:
    a = ["t1", "t2", "t3", "t4", "t5", "t6"]
    b = list(a)
    assert len(extract_common_tags(a, b)) == 5  # COMMON_TAGS_MAX


def test_compute_compatibility_high_score_is_candidate() -> None:
    a = AiUserProfile(userId="a", tags=["food:파스타", "mbti:ENFP"], behaviorVector=[1.0, 0.0])
    b = AiUserProfile(userId="b", tags=["food:파스타", "mbti:ENFP"], behaviorVector=[1.0, 0.0])
    result = compute_compatibility(a, b)
    assert result.score == 1.0
    assert result.is_match_candidate is True
    assert "food:파스타" in result.common_tags


def test_compute_compatibility_low_score_not_candidate() -> None:
    a = AiUserProfile(userId="a", tags=["food:파스타"], behaviorVector=[1.0, 0.0])
    b = AiUserProfile(userId="b", tags=["hobby:등산"], behaviorVector=[0.0, 1.0])
    result = compute_compatibility(a, b)
    assert result.score < 0.65
    assert result.is_match_candidate is False


def test_compute_compatibility_tag_only_when_no_behavior() -> None:
    # MVP: 행동 벡터가 없으면 태그 자카드만으로 점수 → 동일 태그면 1.0
    a = AiUserProfile(userId="a", tags=["food:파스타", "mbti:ENFP"])
    b = AiUserProfile(userId="b", tags=["food:파스타", "mbti:ENFP"])
    result = compute_compatibility(a, b)
    assert result.score == 1.0
    assert result.is_match_candidate is True

def test_api_health() -> None:
    from fastapi.testclient import TestClient
    from app.main import app
    client = TestClient(app)
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok", "service": "sharelove-ai-engine"}

def test_api_compatibility() -> None:
    from fastapi.testclient import TestClient
    from app.main import app
    client = TestClient(app)
    res = client.post("/compatibility", json={
        "user_a": {"userId": "a", "tags": ["food:파스타"], "behaviorVector": []},
        "user_b": {"userId": "b", "tags": ["food:파스타"], "behaviorVector": []}
    })
    assert res.status_code == 200
    data = res.json()
    assert data["score"] == 1.0
    assert data["isMatchCandidate"] is True
    assert "food:파스타" in data["commonTags"]

