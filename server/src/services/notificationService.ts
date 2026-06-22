// 푸시 알림 디스패치 — Firebase 미설정/토큰 없음이면 로그만 남기고, 설정되면 FCM 발송.

import { env } from '../config/env';
import { sendPushMessage } from '../config/firebase';
import { logger } from '../config/logger';
import { prisma } from '../config/prisma';

export interface PushPayload {
  title: string;
  body: string;
  data?: Record<string, string>;
}

const INVALID_TOKEN_CODES = new Set([
  'messaging/invalid-registration-token',
  'messaging/registration-token-not-registered',
]);

function firebaseErrorCode(error: unknown): string | null {
  if (typeof error !== 'object' || error === null || !('code' in error)) return null;
  return typeof error.code === 'string' ? error.code : null;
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
    const code = firebaseErrorCode(e);
    if (code !== null && INVALID_TOKEN_CODES.has(code)) {
      await prisma.user.updateMany({
        where: { id: userId, fcmToken: token },
        data: { fcmToken: null },
      });
      logger.warn('invalid push token cleared', { userId, code });
      return;
    }
    logger.error('push send failed', {
      userId,
      code,
      message: e instanceof Error ? e.message : 'unknown',
    });
  }
}
