// 신고 생성 (유저 → 위험 유저).

import { prisma } from '../config/prisma';
import { AppError } from '../middleware/errorHandler';

export async function createReport(
  reporterId: string,
  reportedId: string,
  reason: string,
): Promise<void> {
  const target = await prisma.user.findUnique({
    where: { id: reportedId },
    select: { id: true },
  });
  if (target === null) {
    throw new AppError(404, 'USER_NOT_FOUND', '신고할 사용자를 찾을 수 없습니다.');
  }
  const duplicate = await prisma.report.findFirst({
    where: {
      reporterId,
      reportedId,
      createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
    },
    select: { id: true },
  });
  if (duplicate !== null) {
    throw new AppError(409, 'REPORT_ALREADY_SUBMITTED', '이미 접수된 신고가 있습니다.');
  }
  await prisma.report.create({ data: { reporterId, reportedId, reason } });
}
