// 신고 생성 (유저 → 위험 유저).

import { prisma } from '../config/prisma';

export async function createReport(
  reporterId: string,
  reportedId: string,
  reason: string,
): Promise<void> {
  await prisma.report.create({ data: { reporterId, reportedId, reason } });
}
