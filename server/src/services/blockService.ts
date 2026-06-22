import { prisma } from '../config/prisma';
import { AppError } from '../middleware/errorHandler';
import type { BlockedUserView } from '@sharelove/shared';

export async function areUsersBlocked(userAId: string, userBId: string): Promise<boolean> {
  const block = await prisma.block.findFirst({
    where: {
      OR: [
        { blockerId: userAId, blockedId: userBId },
        { blockerId: userBId, blockedId: userAId },
      ],
    },
    select: { id: true },
  });
  return block !== null;
}

export async function blockUser(blockerId: string, blockedId: string): Promise<void> {
  if (blockerId === blockedId) {
    throw new AppError(400, 'INVALID_BLOCK', '자기 자신을 차단할 수 없습니다.');
  }

  const target = await prisma.user.findUnique({
    where: { id: blockedId },
    select: { id: true },
  });
  if (target === null) {
    throw new AppError(404, 'USER_NOT_FOUND', '사용자를 찾을 수 없습니다.');
  }

  await prisma.$transaction([
    prisma.block.upsert({
      where: { blockerId_blockedId: { blockerId, blockedId } },
      create: { blockerId, blockedId },
      update: {},
    }),
    prisma.matchRequest.updateMany({
      where: {
        status: { in: ['pending', 'matched'] },
        OR: [
          { userAId: blockerId, userBId: blockedId },
          { userAId: blockedId, userBId: blockerId },
        ],
      },
      data: { status: 'expired' },
    }),
  ]);
}

export async function unblockUser(blockerId: string, blockedId: string): Promise<void> {
  await prisma.block.deleteMany({ where: { blockerId, blockedId } });
}

export async function listBlockedUsers(blockerId: string): Promise<BlockedUserView[]> {
  const blocks = await prisma.block.findMany({
    where: { blockerId },
    orderBy: { createdAt: 'desc' },
    include: {
      blocked: {
        select: { id: true, name: true, profileImageUrl: true },
      },
    },
  });
  return blocks.map((block) => ({
    id: block.blocked.id,
    name: block.blocked.name,
    profileImageUrl: block.blocked.profileImageUrl,
    blockedAt: block.createdAt.toISOString(),
  }));
}
