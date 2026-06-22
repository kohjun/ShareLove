// 푸시 알림 — 권한 요청 + 디바이스 토큰(FCM/APNs) 서버 등록 (best-effort).
// Expo Go/미설정 환경에선 조용히 스킵 — 인앱 매칭 흐름엔 영향 없음(dev build 에서 실동작).

import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { api } from '../api/endpoints';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

let foregroundUnsubscribe: (() => void) | null = null;

export async function registerForPushAsync(): Promise<void> {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: '일반 알림',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#FF2D6F',
      });
    }

    const current = await Notifications.getPermissionsAsync();
    let finalStatus = current.status;
    if (finalStatus !== 'granted') {
      const requested = await Notifications.requestPermissionsAsync();
      finalStatus = requested.status;
    }
    if (finalStatus !== 'granted') return;

    const {
      AuthorizationStatus,
      getMessaging,
      getToken,
      onMessage,
      registerDeviceForRemoteMessages,
      requestPermission,
    } = await import('@react-native-firebase/messaging');
    const messaging = getMessaging();
    await registerDeviceForRemoteMessages(messaging);
    const authorization = await requestPermission(messaging);
    if (
      authorization !== AuthorizationStatus.AUTHORIZED &&
      authorization !== AuthorizationStatus.PROVISIONAL
    ) {
      return;
    }

    const token = await getToken(messaging);
    if (token.length > 0) await api.registerPushToken(token);

    if (foregroundUnsubscribe === null) {
      foregroundUnsubscribe = onMessage(messaging, async (message) => {
        if (message.notification === undefined) return;
        await Notifications.scheduleNotificationAsync({
          content: {
            title: message.notification.title ?? 'ShareLove',
            body: message.notification.body ?? '',
            data: message.data ?? {},
          },
          trigger: null,
        });
      });
    }
  } catch {
    // 미지원/미설정 — 무시
  }
}

export function stopPushListener(): void {
  foregroundUnsubscribe?.();
  foregroundUnsubscribe = null;
}

export async function unregisterForPushAsync(): Promise<void> {
  try {
    await api.unregisterPushToken();
  } catch {
    // The device token is invalidated below even if the API is temporarily unavailable.
  }

  stopPushListener();
  try {
    const { deleteToken, getMessaging } = await import('@react-native-firebase/messaging');
    await deleteToken(getMessaging());
  } catch {
    // Native messaging may be unavailable in local web/Expo Go development.
  }
}
