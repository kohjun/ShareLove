// 푸시 알림 디스패치 — Firebase 미설정/토큰 없음이면 stub 로그, 설정되면 실제 FCM 발송.

import { env } from '../config/env';
import { sendPushMessage } from '../config/firebase';
import { logger } from '../config/logger';
import { prisma } from '../config/prisma';

export interface PushPayload {
  title: string;
  body: string;
  data?: Record<string, string>;
}

export async function notifyUser(userId: string, payload: PushPayload): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { fcmToken: true },
  });
  const token = user?.fcmToken ?? null;

  if (env.FIREBASE_SERVICE_ACCOUNT_PATH === undefined || token === null) {
    logger.info('push (stub)', { userId, title: payload.title, hasToken: token !== null });
    return;
  }

  try {
    await sendPushMessage(token, payload.title, payload.body, payload.data);
  } catch (e) {
    logger.error('push send failed', {
      userId,
      message: e instanceof Error ? e.message : 'unknown',
    });
  }
}
