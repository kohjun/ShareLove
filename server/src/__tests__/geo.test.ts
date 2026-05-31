import { filterWithinRadius, haversineMeters } from '../utils/geo';

describe('haversineMeters', () => {
  it('동일 좌표는 0m', () => {
    expect(haversineMeters({ lat: 37.5, lng: 127 }, { lat: 37.5, lng: 127 })).toBe(0);
  });

  it('위도 1도 ≈ 111.2km', () => {
    const d = haversineMeters({ lat: 0, lng: 0 }, { lat: 1, lng: 0 });
    expect(d).toBeGreaterThan(111_000);
    expect(d).toBeLessThan(111_400);
  });

  it('위도 0.001도 ≈ 111m', () => {
    const d = haversineMeters({ lat: 37.5, lng: 127 }, { lat: 37.501, lng: 127 });
    expect(d).toBeGreaterThan(105);
    expect(d).toBeLessThan(118);
  });
});

describe('filterWithinRadius', () => {
  const self = { lat: 37.5, lng: 127.0 };
  const others = [
    { userId: 'near', location: { lat: 37.501, lng: 127.0 } }, // ~111m
    { userId: 'far', location: { lat: 37.6, lng: 127.0 } }, // ~11km
  ];

  it('500m 이내 유저만 반환', () => {
    expect(filterWithinRadius(self, others, 500)).toEqual(['near']);
  });

  it('반경 0 이면 빈 배열', () => {
    expect(filterWithinRadius(self, others, 0)).toEqual([]);
  });
});
