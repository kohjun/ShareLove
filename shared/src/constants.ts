// 도메인 상수 — 기획서(Requirements/Constraints) 기준 단일 출처(single source of truth)

/** 근접 매칭 기본 반경 (m). 추후 유저 조정 가능 (Step 3) */
export const MATCH_RADIUS_METERS = 500;

/** AI 호환성 점수 임계치 — 이 값 이상일 때만 알림 발송 (Step 4) */
export const COMPATIBILITY_THRESHOLD = 0.65;

/** 위치 캐시 TTL (초) — 개인정보 최소 보유: Redis 5분 (Step 3) */
export const LOCATION_TTL_SECONDS = 300;

/** FREE 유저 1일 매칭 알림 한도 (성숙기엔 1로 조정 예정) */
export const FREE_DAILY_NOTIFY_LIMIT = 3;

/** 매칭 요청 만료 시간 (시간) — notified_at + 2h */
export const MATCH_EXPIRY_HOURS = 2;

/** 동일 두 유저 조합 재알림 금지 쿨다운 (시간) */
export const REMATCH_COOLDOWN_HOURS = 24;

/** AI 호환성 점수 가중치 (Step 4: 0.6*tag + 0.4*behavior) */
export const TAG_WEIGHT = 0.6;
export const BEHAVIOR_WEIGHT = 0.4;

/** 알림 힌트로 노출할 공통 키워드 개수 범위 */
export const COMMON_TAGS_MIN = 3;
export const COMMON_TAGS_MAX = 5;
