jest.mock('../config/prisma', () => ({
  prisma: {
    user: {
      count: jest.fn(),
      update: jest.fn(),
    },
    matchRequest: {
      groupBy: jest.fn(),
      count: jest.fn(),
      updateMany: jest.fn(),
    },
    report: {
      count: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      update: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}));

import { prisma } from '../config/prisma';
import { computeStats, resolveReport } from '../services/adminStatsService';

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

describe('resolveReport', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (prisma.report.update as jest.Mock).mockResolvedValue({});
    (prisma.user.update as jest.Mock).mockResolvedValue({});
    (prisma.matchRequest.updateMany as jest.Mock).mockResolvedValue({ count: 0 });
    (prisma.$transaction as jest.Mock).mockResolvedValue([]);
  });

  it('탈퇴로 익명화된 신고도 조치 완료 상태로 남긴다', async () => {
    (prisma.report.findUniqueOrThrow as jest.Mock).mockResolvedValue({
      reportedId: null,
    });

    await resolveReport('report-1', 'actioned');

    expect(prisma.report.update).toHaveBeenCalledWith({
      where: { id: 'report-1' },
      data: { status: 'actioned' },
    });
    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('활성 계정 신고를 조치하면 계정을 정지하고 매칭을 종료한다', async () => {
    (prisma.report.findUniqueOrThrow as jest.Mock).mockResolvedValue({
      reportedId: 'user-2',
    });

    await resolveReport('report-1', 'actioned');

    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'user-2' },
      data: { suspendedAt: expect.any(Date) },
    });
    expect(prisma.matchRequest.updateMany).toHaveBeenCalledWith({
      where: {
        status: { in: ['pending', 'matched'] },
        OR: [{ userAId: 'user-2' }, { userBId: 'user-2' }],
      },
      data: { status: 'expired' },
    });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });
});
