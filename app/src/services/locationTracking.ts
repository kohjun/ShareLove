import * as Location from 'expo-location';

import { api } from '../api/endpoints';

export type TrackingMode = 'foreground';

export interface TrackingResult {
  ok: boolean;
  mode?: TrackingMode;
  reason?: string;
}

let watchSubscription: Location.LocationSubscription | null = null;

export async function reportCurrentLocationOnce(): Promise<void> {
  const location = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  });
  await api.postLocation({
    lat: location.coords.latitude,
    lng: location.coords.longitude,
  });
}

export async function startLocationTracking(): Promise<TrackingResult> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (permission.status !== 'granted') {
    return { ok: false, reason: '위치 권한이 필요합니다.' };
  }

  await reportCurrentLocationOnce();
  if (watchSubscription === null) {
    watchSubscription = await Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.Balanced,
        timeInterval: 60_000,
        distanceInterval: 50,
      },
      (location) => {
        void api.postLocation({
          lat: location.coords.latitude,
          lng: location.coords.longitude,
        });
      },
    );
  }
  return { ok: true, mode: 'foreground' };
}

export async function stopLocationTracking(): Promise<void> {
  watchSubscription?.remove();
  watchSubscription = null;
}
