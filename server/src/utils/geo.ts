// 지리 계산 — Haversine 거리(m).

import type { GeoPoint } from '@sharelove/shared';

const EARTH_RADIUS_M = 6_371_000;

const toRadians = (deg: number): number => (deg * Math.PI) / 180;

/** 두 좌표 간 대원거리(meters) */
export function haversineMeters(a: GeoPoint, b: GeoPoint): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);

  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** self 기준 radiusMeters 이내의 userId 목록 (순수 함수 — 테스트 용이) */
export function filterWithinRadius(
  self: GeoPoint,
  others: ReadonlyArray<{ userId: string; location: GeoPoint }>,
  radiusMeters: number,
): string[] {
  return others
    .filter((o) => haversineMeters(self, o.location) <= radiusMeters)
    .map((o) => o.userId);
}
