// 매칭 적격성 판단 (순수 함수 — 테스트 용이).

import type { Gender } from '@sharelove/shared';

export function ageFromBirthDate(birthDate: Date, now: Date): number {
  let age = now.getFullYear() - birthDate.getFullYear();
  const monthDiff = now.getMonth() - birthDate.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < birthDate.getDate())) {
    age -= 1;
  }
  return age;
}

export interface EligibilityProfile {
  gender: Gender;
  age: number;
  targetGender: Gender;
  ageMin: number;
  ageMax: number;
}

/** 양방향 선호(성별·나이대)가 모두 충족되어야 매칭 후보 */
export function isMutuallyEligible(a: EligibilityProfile, b: EligibilityProfile): boolean {
  const aWantsB = b.gender === a.targetGender && b.age >= a.ageMin && b.age <= a.ageMax;
  const bWantsA = a.gender === b.targetGender && a.age >= b.ageMin && a.age <= b.ageMax;
  return aWantsB && bWantsA;
}

/** 순서 무관 고유 쌍 키 (24h 중복 알림 방지 락 키에 사용) */
export function pairKey(idA: string, idB: string): string {
  return idA < idB ? `${idA}:${idB}` : `${idB}:${idA}`;
}
