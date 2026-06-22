// 매칭 요청 / 상태 — Step 5 플로우의 계약(contract)
//
// ⚠️ 핵심 제약 (Constraints): 단방향 호감(pass) 여부는 어떤 경우에도 응답에 노출 금지.
//    이를 "데이터 모델 차원"에서 강제하기 위해 클라이언트로 나가는 View 타입에는
//    상대방의 response 필드를 아예 두지 않는다.

import type { ProfileHint, ProfileTagGroups } from './user';

export type MatchResponseChoice = 'pending' | 'like' | 'pass';

export type MatchStatus = 'pending' | 'matched' | 'expired';

/**
 * match_requests 테이블 (서버 내부 전용).
 * 양쪽 응답을 모두 담으므로 절대 그대로 클라이언트에 직렬화하지 않는다.
 */
export interface MatchRequestRecord {
  id: string;
  userAId: string;
  userBId: string;
  aResponse: MatchResponseChoice;
  bResponse: MatchResponseChoice;
  notifiedAt: string;
  /** notifiedAt + MATCH_EXPIRY_HOURS */
  expiresAt: string;
  status: MatchStatus;
  createdAt: string;
}

/** 매칭 성사 시에만 공개되는 상대 프로필 (status === 'matched') */
export interface RevealedProfile {
  userId: string;
  name: string;
  profileImageUrl: string | null;
  commonTags: string[];
  ageBand?: string;
  region?: string;
  tagsByCategory?: ProfileTagGroups;
}

/**
 * 클라이언트로 내려가는 안전한 매칭 상태 View.
 * - myResponse: 내 선택만 포함
 * - 상대방 response 필드는 의도적으로 존재하지 않음 (단방향 호감 비노출)
 * - revealedProfile 은 'matched' 일 때만 채워진다
 */
export interface MatchStateView {
  matchId: string;
  status: MatchStatus;
  myResponse: MatchResponseChoice;
  expiresAt: string;
  /** 알림 단계에서 노출되는 익명 힌트 */
  hint: ProfileHint;
  /** status === 'matched' 일 때만 존재 */
  revealedProfile?: RevealedProfile;
}

/** 호감/패스 응답 입력 (pending 제외) */
export interface RespondToMatchInput {
  response: Exclude<MatchResponseChoice, 'pending'>;
}
