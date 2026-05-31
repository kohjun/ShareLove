// 태그 마스터 데이터 — 온보딩 태그 선택 UI(app) 와 서버 검증(server) 단일 출처.
// 멀티 선택. 카테고리: 음식 / 취미 / 라이프스타일 / MBTI.

import type { TagCategory } from './types/user';

export const TAG_OPTIONS: Record<TagCategory, readonly string[]> = {
  food: [
    '한식', '일식', '중식', '양식', '파스타', '스시', '고기', '채식',
    '매운음식', '디저트', '커피', '와인', '맥주',
  ],
  hobby: [
    '영화', '음악', '독서', '게임', '등산', '러닝', '헬스', '요가',
    '여행', '사진', '요리', '드로잉', '캠핑', '공연관람',
  ],
  lifestyle: [
    '아침형', '저녁형', '집순이집돌이', '액티브', '미니멀', '비흡연',
    '운동루틴', '자기계발', '맛집탐방', '반려동물',
  ],
  mbti: [
    'INTJ', 'INTP', 'ENTJ', 'ENTP', 'INFJ', 'INFP', 'ENFJ', 'ENFP',
    'ISTJ', 'ISFJ', 'ESTJ', 'ESFJ', 'ISTP', 'ISFP', 'ESTP', 'ESFP',
  ],
};

export const TAG_CATEGORIES = Object.keys(TAG_OPTIONS) as TagCategory[];

/** 제출된 (카테고리, 값) 이 마스터 목록에 존재하는지 검증 */
export function isValidTag(category: TagCategory, value: string): boolean {
  const options = TAG_OPTIONS[category];
  return options !== undefined && options.includes(value);
}
