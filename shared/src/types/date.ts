// 데이트 장소 추천 (Step 7, PREMIUM).

export interface DateRecommendation {
  title: string;
  category: string;
  /** 추천 이유 (공통 관심사·시간대·날씨 반영) */
  reason: string;
  /** 지도 검색용 질의 */
  mapQuery: string;
}

export interface DateRecommendationCard extends DateRecommendation {
  kakaoMapUrl: string;
  naverMapUrl: string;
}

export interface DateRecommendations {
  items: DateRecommendationCard[];
}
