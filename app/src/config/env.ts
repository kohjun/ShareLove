// 클라이언트 설정 — EXPO_PUBLIC_ 환경변수는 빌드 시 인라인된다.

const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000/api';
const authMode = (process.env.EXPO_PUBLIC_AUTH_MODE ?? 'stub') as 'stub' | 'firebase';

export const config = {
  apiUrl,
  authMode,
} as const;
