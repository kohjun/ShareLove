// AI 매칭 엔진 계약 (Step 4) — server ↔ ai-engine(FastAPI) 간 JSON 스키마와 일치해야 함.
// (Python 쪽 pydantic 모델 app/models.py 와 동일 형태 유지)

export interface AiUserProfile {
  userId: string;
  /** 평탄화된 태그 값 목록 (예: "food:파스타", "mbti:ENFP") */
  tags: string[];
  /** 행동 데이터 임베딩 벡터 */
  behaviorVector: number[];
}

export interface CompatibilityRequest {
  userA: AiUserProfile;
  userB: AiUserProfile;
}

export interface CompatibilityResult {
  /** 호환성 점수 0~1 */
  score: number;
  /** 공통점 키워드 3~5개 (알림 힌트) */
  commonTags: string[];
  /** score >= COMPATIBILITY_THRESHOLD */
  isMatchCandidate: boolean;
}
