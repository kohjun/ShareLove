// Firebase JS SDK (RTDB 채팅 전용). 설정이 없으면 비활성 — 채팅 화면이 안내 상태로 처리.
// 인증은 자체 JWT 를 쓰므로 여기선 Database 만 초기화한다.

import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getDatabase, type Database } from 'firebase/database';

const config = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  databaseURL: process.env.EXPO_PUBLIC_FIREBASE_DATABASE_URL,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

export const isFirebaseConfigured =
  typeof config.databaseURL === 'string' && config.databaseURL.length > 0;

let database: Database | null = null;
if (isFirebaseConfigured) {
  const app: FirebaseApp = getApps().length > 0 ? getApps()[0] : initializeApp(config);
  database = getDatabase(app);
}

export const rtdb = database;
