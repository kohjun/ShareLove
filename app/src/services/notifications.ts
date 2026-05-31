// 푸시 알림 — 권한 요청 + 디바이스 토큰(FCM/APNs) 서버 등록 (best-effort).
// Expo Go/미설정 환경에선 조용히 스킵 — 인앱 매칭 흐름엔 영향 없음(dev build 에서 실동작).

import * as Notifications from 'expo-notifications';

import { api } from '../api/endpoints';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function registerForPushAsync(): Promise<void> {
  try {
    const current = await Notifications.getPermissionsAsync();
    let status = current.status;
    if (status !== 'granted') {
      const requested = await Notifications.requestPermissionsAsync();
      status = requested.status;
    }
    if (status !== 'granted') return;

    const token = await Notifications.getDevicePushTokenAsync();
    if (typeof token.data === 'string' && token.data.length > 0) {
      await api.registerPushToken(token.data);
    }
  } catch {
    // 미지원/미설정 — 무시
  }
}
