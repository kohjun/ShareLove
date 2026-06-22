jest.mock('../config/env', () => ({
  env: { FIREBASE_SERVICE_ACCOUNT_PATH: '/run/secrets/firebase.json' },
}));
jest.mock('../config/firebase', () => ({
  sendPushMessage: jest.fn(),
}));
jest.mock('../config/prisma', () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
      updateMany: jest.fn(),
    },
  },
}));
jest.mock('../config/logger', () => ({
  logger: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

import { sendPushMessage } from '../config/firebase';
import { logger } from '../config/logger';
import { prisma } from '../config/prisma';
import { notifyUser } from '../services/notificationService';

const sendPush = sendPushMessage as jest.MockedFunction<typeof sendPushMessage>;

beforeEach(() => {
  jest.clearAllMocks();
  (prisma.user.findUnique as jest.Mock).mockResolvedValue({ fcmToken: 'token-1' });
  (prisma.user.updateMany as jest.Mock).mockResolvedValue({ count: 1 });
  sendPush.mockResolvedValue();
});

describe('notificationService', () => {
  it('등록된 토큰으로 알림을 전송한다', async () => {
    await notifyUser('user-1', {
      title: '매칭 성사',
      body: '대화를 시작해보세요.',
      data: { matchId: 'match-1' },
    });

    expect(sendPush).toHaveBeenCalledWith(
      'token-1',
      '매칭 성사',
      '대화를 시작해보세요.',
      { matchId: 'match-1' },
    );
  });

  it('토큰이 없으면 외부 전송을 생략한다', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({ fcmToken: null });

    await notifyUser('user-1', { title: 'ShareLove', body: '알림' });

    expect(sendPush).not.toHaveBeenCalled();
    expect(logger.info).toHaveBeenCalled();
  });

  it('FCM에서 폐기된 토큰은 현재 값이 같을 때만 제거한다', async () => {
    sendPush.mockRejectedValue(
      Object.assign(new Error('token is no longer valid'), {
        code: 'messaging/registration-token-not-registered',
      }),
    );

    await notifyUser('user-1', { title: 'ShareLove', body: '알림' });

    expect(prisma.user.updateMany).toHaveBeenCalledWith({
      where: { id: 'user-1', fcmToken: 'token-1' },
      data: { fcmToken: null },
    });
    expect(logger.warn).toHaveBeenCalled();
    expect(logger.error).not.toHaveBeenCalled();
  });

  it('일시적인 FCM 오류에서는 토큰을 유지한다', async () => {
    sendPush.mockRejectedValue(
      Object.assign(new Error('service unavailable'), {
        code: 'messaging/server-unavailable',
      }),
    );

    await notifyUser('user-1', { title: 'ShareLove', body: '알림' });

    expect(prisma.user.updateMany).not.toHaveBeenCalled();
    expect(logger.error).toHaveBeenCalledWith(
      'push send failed',
      expect.objectContaining({
        userId: 'user-1',
        code: 'messaging/server-unavailable',
      }),
    );
  });
});
