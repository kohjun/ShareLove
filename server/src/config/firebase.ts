// Firebase Admin — Phone Auth ID 토큰 검증 + 프로필 이미지 업로드 URL 발급.
// 자격증명이 없으면 lazy init 시점에 명확히 에러를 던진다(부팅은 막지 않음).

import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getMessaging } from 'firebase-admin/messaging';
import { getStorage } from 'firebase-admin/storage';
import type { ProfileImageUploadTarget } from '@sharelove/shared';

import { env } from './env';
import { AppError } from '../middleware/errorHandler';

let cachedApp: App | undefined;

function getApp(): App {
  if (cachedApp !== undefined) return cachedApp;

  const existing = getApps();
  if (existing.length > 0) {
    cachedApp = existing[0];
    return cachedApp;
  }

  if (env.FIREBASE_SERVICE_ACCOUNT_PATH === undefined) {
    throw new AppError(
      500,
      'FIREBASE_NOT_CONFIGURED',
      'Firebase 서비스 계정이 설정되지 않았습니다 (FIREBASE_SERVICE_ACCOUNT_PATH).',
    );
  }

  cachedApp = initializeApp({
    credential: cert(env.FIREBASE_SERVICE_ACCOUNT_PATH),
    storageBucket: env.FIREBASE_STORAGE_BUCKET,
  });
  return cachedApp;
}

export interface FirebasePhoneIdentity {
  uid: string;
  phone: string | null;
}

/** 클라이언트가 전화 인증으로 받은 Firebase ID 토큰 검증 */
export async function verifyFirebaseIdToken(idToken: string): Promise<FirebasePhoneIdentity> {
  const decoded = await getAuth(getApp()).verifyIdToken(idToken);
  return { uid: decoded.uid, phone: decoded.phone_number ?? null };
}

/** 프로필 이미지 직접 업로드용 v4 signed URL (PUT) 발급 */
export async function createProfileImageUploadUrl(
  userId: string,
  contentType: string,
): Promise<ProfileImageUploadTarget> {
  const bucket = getStorage(getApp()).bucket();
  const objectPath = `profile-images/${userId}/${Date.now()}`;
  const file = bucket.file(objectPath);
  const expiresInSeconds = 600;

  const [uploadUrl] = await file.getSignedUrl({
    version: 'v4',
    action: 'write',
    expires: Date.now() + expiresInSeconds * 1000,
    contentType,
  });

  // NOTE(Phase 2): 버킷 공개/다운로드 토큰 정책에 맞춰 접근 URL 전략 재검토 필요.
  const publicUrl = `https://storage.googleapis.com/${bucket.name}/${objectPath}`;
  return { uploadUrl, publicUrl, expiresInSeconds };
}

/** FCM 단건 푸시 발송 (Firebase 미설정 시 getApp() 에서 throw → 호출부에서 처리) */
export async function sendPushMessage(
  token: string,
  title: string,
  body: string,
  data?: Record<string, string>,
): Promise<void> {
  await getMessaging(getApp()).send({
    token,
    notification: { title, body },
    ...(data !== undefined ? { data } : {}),
  });
}
