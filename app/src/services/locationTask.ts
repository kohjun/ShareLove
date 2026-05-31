// 백그라운드 위치 task. 반드시 컴포넌트 밖(전역)에서 등록 → App.tsx 에서 side-effect import.

import * as TaskManager from 'expo-task-manager';
import type { LocationObject } from 'expo-location';

import { api } from '../api/endpoints';

export const LOCATION_TASK = 'sharelove-location-task';

interface LocationTaskData {
  locations: LocationObject[];
}

TaskManager.defineTask<LocationTaskData>(LOCATION_TASK, async ({ data, error }) => {
  if (error !== null) return;
  const locations = data.locations;
  if (locations.length === 0) return;
  const last = locations[locations.length - 1];
  await api.postLocation({ lat: last.coords.latitude, lng: last.coords.longitude });
});
