// 온보딩/프로필 입출력 DTO — server API 와 app 폼이 공유.

import type { Gender, SubscriptionTier, TagCategory } from './user';

/** 자기 자신에게 반환되는 안전한 유저 표현 (내부 카운터/타임스탬프 제외) */
export interface UserPublic {
  id: string;
  phone: string;
  name: string;
  birthDate: string | null;
  gender: Gender | null;
  region: string | null;
  profileImageUrl: string | null;
  subscriptionTier: SubscriptionTier;
  onboarded: boolean;
  /** 현재 동의한 외부 AI 데이터 처리 고지 버전. 미동의/철회 시 null. */
  aiConsentVersion: string | null;
}

/** 화면 2 — 기본 정보 입력 */
export interface UpdateBasicInfoInput {
  name: string;
  /** YYYY-MM-DD */
  birthDate: string;
  gender: Gender;
  region: string;
}

/** 화면 3 — 태그 멀티 선택 */
export interface TagSelection {
  category: TagCategory;
  value: string;
}
export interface SetTagsInput {
  tags: TagSelection[];
}

/** 화면 5 — 매칭 상대 조건 */
export interface SetPreferencesInput {
  targetGender: Gender;
  ageMin: number;
  ageMax: number;
}

/** 가입 후 프로필에서 조회·수정하는 관심사 및 매칭 조건 */
export interface UserMatchSettings {
  tags: TagSelection[];
  preferences: SetPreferencesInput | null;
}

export interface UpdateMatchSettingsInput {
  tags: TagSelection[];
  preferences: SetPreferencesInput;
}

/** 화면 4 — 프로필 이미지 업로드 대상 (signed URL) */
export interface ProfileImageUploadTarget {
  /** 클라이언트가 PUT 업로드할 signed URL */
  uploadUrl: string;
  /** 업로드 후 저장할 최종 접근 URL */
  publicUrl: string;
  expiresInSeconds: number;
}
