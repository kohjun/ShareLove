// Firebase Admin — Phone Auth ID 토큰 검증 + 프로필 이미지 업로드 URL 발급.
// 자격증명이 없으면 lazy init 시점에 명확히 에러를 던진다(부팅은 막지 않음).

import { randomUUID } from 'node:crypto';

import type { App } from 'firebase-admin/app';
import type { ProfileImageUploadTarget } from '@sharelove/shared';

import { env } from './env';
import { AppError } from '../middleware/errorHandler';
import { assertProfileImageIsSafe } from '../services/imageModerationService';

let cachedApp: App | undefined;

function firebaseAppSdk(): typeof import('firebase-admin/app') {
  return require('firebase-admin/app') as typeof import('firebase-admin/app');
}

function firebaseAuthSdk(): typeof import('firebase-admin/auth') {
  return require('firebase-admin/auth') as typeof import('firebase-admin/auth');
}

function firebaseMessagingSdk(): typeof import('firebase-admin/messaging') {
  return require('firebase-admin/messaging') as typeof import('firebase-admin/messaging');
}

function firebaseStorageSdk(): typeof import('firebase-admin/storage') {
  return require('firebase-admin/storage') as typeof import('firebase-admin/storage');
}

function getApp(): App {
  if (cachedApp !== undefined) return cachedApp;

  const { cert, getApps, initializeApp } = firebaseAppSdk();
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
  if (env.NODE_ENV !== 'production' && idToken.startsWith('stub-id-token:')) {
    const phone = idToken.substring('stub-id-token:'.length);
    // Remove non-numeric characters for clean UID generation
    const cleanPhone = phone.replace(/[^0-9+]/g, '');
    return {
      uid: `stub-uid-${cleanPhone}`,
      phone: cleanPhone || null,
    };
  }

  try {
    const decoded = await firebaseAuthSdk().getAuth(getApp()).verifyIdToken(idToken);
    if (decoded.phone_number === undefined) {
      throw new AppError(
        401,
        'PHONE_AUTH_REQUIRED',
        '전화번호 인증으로 발급된 토큰이 필요합니다.',
      );
    }
    return { uid: decoded.uid, phone: decoded.phone_number };
  } catch (error) {
    if (error instanceof AppError) throw error;
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code: unknown }).code)
        : '';
    if (
      [
        'auth/argument-error',
        'auth/id-token-expired',
        'auth/id-token-revoked',
        'auth/invalid-id-token',
        'auth/user-disabled',
      ].includes(code)
    ) {
      throw new AppError(
        401,
        'INVALID_FIREBASE_TOKEN',
        '인증이 만료되었거나 유효하지 않습니다.',
      );
    }
    throw error;
  }
}

export async function deleteFirebaseUser(uid: string): Promise<void> {
  if (
    env.NODE_ENV !== 'production' &&
    (env.FIREBASE_SERVICE_ACCOUNT_PATH === undefined ||
      env.FIREBASE_SERVICE_ACCOUNT_PATH === '')
  ) {
    return;
  }
  try {
    await firebaseAuthSdk().getAuth(getApp()).deleteUser(uid);
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code: unknown }).code)
        : '';
    if (code !== 'auth/user-not-found') throw error;
  }
}

export async function deleteFirebaseProfileImages(userId: string): Promise<void> {
  if (
    env.NODE_ENV !== 'production' &&
    (env.FIREBASE_SERVICE_ACCOUNT_PATH === undefined ||
      env.FIREBASE_SERVICE_ACCOUNT_PATH === '')
  ) {
    return;
  }
  await firebaseStorageSdk()
    .getStorage(getApp())
    .bucket()
    .deleteFiles({ prefix: `profile-images/${userId}/`, force: true });
}

export function profileImageObjectPathFromUrl(
  userId: string,
  imageUrl: string,
  bucketName: string,
): string | null {
  let parsed: URL;
  try {
    parsed = new URL(imageUrl);
  } catch {
    return null;
  }

  let objectPath: string | null = null;
  if (parsed.hostname === 'firebasestorage.googleapis.com') {
    const prefix = `/v0/b/${bucketName}/o/`;
    if (parsed.pathname.startsWith(prefix)) {
      objectPath = decodeURIComponent(parsed.pathname.slice(prefix.length));
    }
  } else if (parsed.hostname === 'storage.googleapis.com') {
    const prefix = `/${bucketName}/`;
    if (parsed.pathname.startsWith(prefix)) {
      objectPath = decodeURIComponent(parsed.pathname.slice(prefix.length));
    }
  }

  const userPrefix = `profile-images/${userId}/`;
  return objectPath !== null && objectPath.startsWith(userPrefix) ? objectPath : null;
}

export async function deleteFirebaseProfileImage(
  userId: string,
  imageUrl: string,
): Promise<void> {
  if (
    env.NODE_ENV !== 'production' &&
    (env.FIREBASE_SERVICE_ACCOUNT_PATH === undefined ||
      env.FIREBASE_SERVICE_ACCOUNT_PATH === '')
  ) {
    return;
  }
  const bucket = firebaseStorageSdk().getStorage(getApp()).bucket();
  const objectPath = profileImageObjectPathFromUrl(userId, imageUrl, bucket.name);
  if (objectPath === null) return;
  await bucket.file(objectPath).delete({ ignoreNotFound: true });
}

/** 프로필 이미지 직접 업로드용 v4 signed URL (PUT) 발급 */
export async function createProfileImageUploadUrl(
  userId: string,
  contentType: string,
  host?: string,
): Promise<ProfileImageUploadTarget> {
  // 개발 모드이면서 Firebase 자격증명이 없는 경우 로컬 우회(Mock) 주소 및 Picsum 플레이스홀더 제공
  if (
    env.NODE_ENV !== 'production' &&
    (env.FIREBASE_SERVICE_ACCOUNT_PATH === undefined ||
      env.FIREBASE_SERVICE_ACCOUNT_PATH === '')
  ) {
    const serverHost = host || `localhost:${env.PORT}`;
    return {
      uploadUrl: `http://${serverHost}/api/local-upload`,
      publicUrl: `https://picsum.photos/seed/user-${userId}/200`,
      expiresInSeconds: 600,
    };
  }

  const bucket = firebaseStorageSdk().getStorage(getApp()).bucket();
  const objectPath = `profile-images/${userId}/${Date.now()}`;
  const file = bucket.file(objectPath);
  const expiresInSeconds = 600;

  const [uploadUrl] = await file.getSignedUrl({
    version: 'v4',
    action: 'write',
    expires: Date.now() + expiresInSeconds * 1000,
    contentType,
  });

  const publicUrl = `https://storage.googleapis.com/${bucket.name}/${objectPath}`;
  return { uploadUrl, publicUrl, expiresInSeconds };
}

export async function validateAndPublishProfileImage(
  userId: string,
  publicUrl: string,
): Promise<string> {
  if (env.NODE_ENV !== 'production') return publicUrl;
  const bucket = firebaseStorageSdk().getStorage(getApp()).bucket();
  const prefix = `https://storage.googleapis.com/${bucket.name}/profile-images/${userId}/`;
  if (!publicUrl.startsWith(prefix)) {
    throw new AppError(400, 'INVALID_PROFILE_IMAGE_URL', '허용되지 않은 이미지 경로입니다.');
  }

  const objectPath = decodeURIComponent(
    publicUrl.slice(`https://storage.googleapis.com/${bucket.name}/`.length),
  );
  const file = bucket.file(objectPath);
  const [exists] = await file.exists();
  if (!exists) {
    throw new AppError(400, 'PROFILE_IMAGE_NOT_FOUND', '업로드된 이미지를 찾을 수 없습니다.');
  }

  const [metadata] = await file.getMetadata();
  const size = Number(metadata.size ?? 0);
  const contentType = metadata.contentType ?? '';
  const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
  if (size <= 0 || size > 5 * 1024 * 1024 || !allowedTypes.has(contentType)) {
    await file.delete({ ignoreNotFound: true });
    throw new AppError(
      400,
      'INVALID_PROFILE_IMAGE',
      '프로필 이미지는 JPEG, PNG, WebP 형식의 5MB 이하 파일이어야 합니다.',
    );
  }

  try {
    await assertProfileImageIsSafe(`gs://${bucket.name}/${objectPath}`);
  } catch (error) {
    await file.delete({ ignoreNotFound: true });
    throw error;
  }

  const downloadToken = randomUUID();
  await file.setMetadata({
    cacheControl: 'private, max-age=3600',
    metadata: { firebaseStorageDownloadTokens: downloadToken },
  });
  return `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(
    objectPath,
  )}?alt=media&token=${downloadToken}`;
}

/** FCM 단건 푸시 발송 (Firebase 미설정 시 getApp() 에서 throw → 호출부에서 처리) */
export async function sendPushMessage(
  token: string,
  title: string,
  body: string,
  data?: Record<string, string>,
): Promise<void> {
  await firebaseMessagingSdk().getMessaging(getApp()).send({
    token,
    notification: { title, body },
    android: {
      priority: 'high',
      notification: {
        channelId: 'default',
        color: '#FF2D6F',
        sound: 'default',
      },
    },
    apns: {
      payload: {
        aps: {
          sound: 'default',
        },
      },
    },
    ...(data !== undefined ? { data } : {}),
  });
}
