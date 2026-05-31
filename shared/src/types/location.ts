// 위치 / 근접 감지 — Step 3
// 영구 저장 금지: 런타임/Redis(TTL 5분) 캐시 전용 계약.

export interface GeoPoint {
  lat: number;
  lng: number;
}

/** 클라이언트 → 서버 위치 업데이트 페이로드 */
export interface LocationUpdate extends GeoPoint {
  /** ISO 8601 timestamp */
  timestamp: string;
}

/** Redis 캐시 형태 — key: `user:location:{userId}`, TTL: LOCATION_TTL_SECONDS */
export interface CachedLocation extends GeoPoint {
  /** epoch milliseconds */
  timestamp: number;
}

/** 두 유저 간 근접 판정 결과 (Haversine) */
export interface ProximityResult {
  userAId: string;
  userBId: string;
  distanceMeters: number;
  withinRadius: boolean;
}
