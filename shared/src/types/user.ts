// 유저 / 프로필 / 태그 / 선호 조건 — MySQL 스키마(Step 2)와 1:1 대응

export type Gender = 'male' | 'female' | 'other';

export type SubscriptionTier = 'free' | 'premium' | 'vip';

/** 취향 태그 카테고리 (멀티 선택) */
export type TagCategory = 'food' | 'hobby' | 'lifestyle' | 'mbti';

/** users 테이블 */
export interface User {
  id: string;
  phone: string;
  name: string;
  /** ISO 8601 date (YYYY-MM-DD) */
  birthDate: string;
  gender: Gender;
  region: string;
  profileImageUrl: string | null;
  subscriptionTier: SubscriptionTier;
  dailyNotifyCount: number;
  /** ISO 8601 timestamp — 매일 자정 리셋 기준 */
  notifyResetAt: string;
  createdAt: string;
  updatedAt: string;
}

/** user_tags 테이블 (userId + category + value) */
export interface UserTag {
  userId: string;
  tagCategory: TagCategory;
  tagValue: string;
}

/** user_preferences 테이블 — 매칭 상대 조건 */
export interface UserPreferences {
  userId: string;
  targetGender: Gender;
  ageMin: number;
  ageMax: number;
}

export interface BlockedUserView {
  id: string;
  name: string;
  profileImageUrl: string | null;
  blockedAt: string;
}

export type ProfileTagGroups = Partial<Record<TagCategory, string[]>>;

/**
 * 알림 시 노출되는 익명 프로필 힌트.
 * 이름/얼굴은 절대 포함하지 않는다 (Context: 상대방 이름/얼굴 미노출).
 */
export interface ProfileHint {
  /** 공통 태그 키워드 3~5개 */
  commonTags: string[];
  /** 선택적 나이대 밴드 (예: "20대 후반") — 정확한 나이 비노출 */
  ageBand?: string;
  region?: string;
  tagsByCategory?: ProfileTagGroups;
  conversationStarters?: string[];
}
