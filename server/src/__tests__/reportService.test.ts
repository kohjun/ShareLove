jest.mock('../config/prisma', () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
    },
    report: {
      findFirst: jest.fn(),
      create: jest.fn(),
    },
  },
}));

import { prisma } from '../config/prisma';
import { createReport } from '../services/reportService';

beforeEach(() => {
  jest.clearAllMocks();
  (prisma.user.findUnique as jest.Mock).mockResolvedValue({ id: 'user-2' });
  (prisma.report.findFirst as jest.Mock).mockResolvedValue(null);
  (prisma.report.create as jest.Mock).mockResolvedValue({});
});

describe('reportService', () => {
  it('존재하는 사용자의 신고를 저장한다', async () => {
    await createReport('user-1', 'user-2', '부적절한 언행');

    expect(prisma.report.create).toHaveBeenCalledWith({
      data: {
        reporterId: 'user-1',
        reportedId: 'user-2',
        reason: '부적절한 언행',
      },
    });
  });

  it('존재하지 않는 사용자 신고는 404로 거부한다', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);

    await expect(
      createReport('user-1', 'missing-user', '신고'),
    ).rejects.toMatchObject({ code: 'USER_NOT_FOUND', status: 404 });

    expect(prisma.report.findFirst).not.toHaveBeenCalled();
    expect(prisma.report.create).not.toHaveBeenCalled();
  });

  it('24시간 내 같은 대상을 반복 신고하지 못하게 한다', async () => {
    (prisma.report.findFirst as jest.Mock).mockResolvedValue({ id: 'report-1' });

    await expect(
      createReport('user-1', 'user-2', '반복 신고'),
    ).rejects.toMatchObject({ code: 'REPORT_ALREADY_SUBMITTED', status: 409 });

    expect(prisma.report.create).not.toHaveBeenCalled();
  });
});
