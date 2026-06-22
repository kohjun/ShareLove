// 관리자 집계 통계 + 신고 관리.

import type { AdminStats, ReportStatus, ReportView } from '@sharelove/shared';

import { prisma } from '../config/prisma';

const round = (n: number): number => Math.round(n * 10000) / 10000;

export interface RawCounts {
  totalUsers: number;
  premiumUsers: number;
  matched: number;
  pending: number;
  expired: number;
  notificationsToday: number;
  pendingReports: number;
}

/** 순수 — 비율 계산 (테스트 용이) */
export function computeStats(c: RawCounts): AdminStats {
  const total = c.matched + c.pending + c.expired;
  return {
    totalUsers: c.totalUsers,
    premiumUsers: c.premiumUsers,
    premiumConversionRate: c.totalUsers > 0 ? round(c.premiumUsers / c.totalUsers) : 0,
    notificationsToday: c.notificationsToday,
    matches: {
      total,
      matched: c.matched,
      pending: c.pending,
      expired: c.expired,
      matchRate: total > 0 ? round(c.matched / total) : 0,
    },
    pendingReports: c.pendingReports,
  };
}

export async function getStats(now: Date = new Date()): Promise<AdminStats> {
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);

  const [totalUsers, premiumUsers, grouped, notificationsToday, pendingReports] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { subscriptionTier: { in: ['premium', 'vip'] } } }),
    prisma.matchRequest.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.matchRequest.count({ where: { notifiedAt: { gte: startOfDay } } }),
    prisma.report.count({ where: { status: 'pending' } }),
  ]);

  const countFor = (s: 'matched' | 'pending' | 'expired'): number =>
    grouped.find((g) => g.status === s)?._count._all ?? 0;

  return computeStats({
    totalUsers,
    premiumUsers,
    matched: countFor('matched'),
    pending: countFor('pending'),
    expired: countFor('expired'),
    notificationsToday,
    pendingReports,
  });
}

export async function listReports(): Promise<ReportView[]> {
  const reports = await prisma.report.findMany({ orderBy: { createdAt: 'desc' }, take: 100 });
  return reports.map((r) => ({
    id: r.id,
    reportedId: r.reportedId,
    reason: r.reason,
    status: r.status,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function resolveReport(id: string, status: ReportStatus): Promise<void> {
  if (status === 'actioned') {
    const report = await prisma.report.findUniqueOrThrow({
      where: { id },
      select: { reportedId: true },
    });
    if (report.reportedId === null) {
      await prisma.report.update({ where: { id }, data: { status } });
      return;
    }
    await prisma.$transaction([
      prisma.report.update({ where: { id }, data: { status } }),
      prisma.user.update({
        where: { id: report.reportedId },
        data: { suspendedAt: new Date() },
      }),
      prisma.matchRequest.updateMany({
        where: {
          status: { in: ['pending', 'matched'] },
          OR: [{ userAId: report.reportedId }, { userBId: report.reportedId }],
        },
        data: { status: 'expired' },
      }),
    ]);
    return;
  }
  await prisma.report.update({ where: { id }, data: { status } });
}
