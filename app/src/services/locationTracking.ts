// 위치 추적 제어 — 포그라운드 watch + (dev build) 백그라운드 task.
// startLocationUpdatesAsync 는 포그라운드/백그라운드 모두 커버하므로,
// 백그라운드가 가능하면 그것만 쓰고, 불가(Expo Go)하면 포그라운드 watch 로 폴백한다.

import * as Location from 'expo-location';

import { api } from '../api/endpoints';
import { LOCATION_TASK } from './locationTask';

export type TrackingMode = 'background' | 'foreground';

export interface TrackingResult {
  ok: boolean;
  mode?: TrackingMode;
  reason?: string;
}

let watchSubscription: Location.LocationSubscription | null = null;

export async function reportCurrentLocationOnce(): Promise<void> {
  const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  await api.postLocation({ lat: loc.coords.latitude, lng: loc.coords.longitude });
}

export async function startLocationTracking(): Promise<TrackingResult> {
  const fg = await Location.requestForegroundPermissionsAsync();
  if (fg.status !== 'granted') {
    return { ok: false, reason: '위치 권한이 필요합니다.' };
  }

  await reportCurrentLocationOnce();

  try {
    const bg = await Location.requestBackgroundPermissionsAsync();
    const already = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK);
    if (bg.status === 'granted' && !already) {
      await Location.startLocationUpdatesAsync(LOCATION_TASK, {
        accuracy: Location.Accuracy.Balanced,
        timeInterval: 60_000,
        distanceInterval: 50,
        pausesUpdatesAutomatically: true,
        foregroundService: {
          notificationTitle: 'ShareLove',
          notificationBody: '근처의 잘 맞는 상대를 찾는 중이에요',
        },
      });
      return { ok: true, mode: 'background' };
    }
  } catch {
    // Expo Go 등 백그라운드 미지원 → 포그라운드 watch 폴백
  }

  if (watchSubscription === null) {
    watchSubscription = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.Balanced, timeInterval: 60_000, distanceInterval: 50 },
      (loc) => {
        void api.postLocation({ lat: loc.coords.latitude, lng: loc.coords.longitude });
      },
    );
  }
  return { ok: true, mode: 'foreground' };
}

export async function stopLocationTracking(): Promise<void> {
  if (watchSubscription !== null) {
    watchSubscription.remove();
    watchSubscription = null;
  }
  try {
    const already = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK);
    if (already) await Location.stopLocationUpdatesAsync(LOCATION_TASK);
  } catch {
    // ignore
  }
}
