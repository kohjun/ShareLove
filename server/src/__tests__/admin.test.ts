import { computeStats } from '../services/adminStatsService';

describe('computeStats', () => {
  it('전환율·성사율을 계산한다', () => {
    const s = computeStats({
      totalUsers: 10,
      premiumUsers: 3,
      matched: 2,
      pending: 5,
      expired: 3,
      notificationsToday: 7,
      pendingReports: 1,
    });
    expect(s.premiumConversionRate).toBe(0.3);
    expect(s.matches.total).toBe(10);
    expect(s.matches.matchRate).toBe(0.2);
    expect(s.notificationsToday).toBe(7);
    expect(s.pendingReports).toBe(1);
  });

  it('0으로 나누지 않는다', () => {
    const s = computeStats({
      totalUsers: 0,
      premiumUsers: 0,
      matched: 0,
      pending: 0,
      expired: 0,
      notificationsToday: 0,
      pendingReports: 0,
    });
    expect(s.premiumConversionRate).toBe(0);
    expect(s.matches.matchRate).toBe(0);
  });
});
