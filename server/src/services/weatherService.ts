// 날씨 요약 — OpenWeather (키 없으면 null → 추천에서 생략).

import { env } from '../config/env';
import { logger } from '../config/logger';

interface OpenWeatherResponse {
  weather?: Array<{ description?: string }>;
  main?: { temp?: number };
}

export async function getWeatherSummary(lat: number, lng: number): Promise<string | null> {
  if (env.OPENWEATHER_API_KEY === undefined) return null;
  try {
    const url =
      `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lng}` +
      `&appid=${env.OPENWEATHER_API_KEY}&units=metric&lang=kr`;
    const res = await fetch(url, { signal: AbortSignal.timeout(5_000) });
    if (!res.ok) return null;
    const data = (await res.json()) as OpenWeatherResponse;
    const description = data.weather?.[0]?.description ?? '';
    const temp = data.main?.temp;
    if (temp !== undefined) return `${description}, ${Math.round(temp)}°C`.trim();
    return description.length > 0 ? description : null;
  } catch (e) {
    logger.error('weather fetch failed', { message: e instanceof Error ? e.message : 'unknown' });
    return null;
  }
}
