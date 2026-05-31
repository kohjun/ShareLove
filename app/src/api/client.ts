// 타입 안전 API 클라이언트 — 액세스 토큰 주입 + 401 시 1회 자동 refresh.

import type { ApiResponse, AuthTokens } from '@sharelove/shared';

import { config } from '../config/env';
import { clearTokens, getAccessToken, getRefreshToken, saveTokens } from '../storage/tokenStore';

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface RequestOptions {
  method?: Method;
  body?: unknown;
  /** 액세스 토큰을 Authorization 헤더로 첨부 */
  auth?: boolean;
}

async function rawRequest<T>(
  path: string,
  opts: RequestOptions,
  token: string | null,
): Promise<{ status: number; body: ApiResponse<T> }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token !== null) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${config.apiUrl}${path}`, {
    method: opts.method ?? 'GET',
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const body = (await res.json()) as ApiResponse<T>;
  return { status: res.status, body };
}

// 동시 401 들이 refresh 를 중복 호출하지 않도록 단일 프라미스로 합류
let refreshing: Promise<boolean> | null = null;

async function refreshTokens(): Promise<boolean> {
  if (refreshing !== null) return refreshing;
  refreshing = (async () => {
    const refreshToken = await getRefreshToken();
    if (refreshToken === null) return false;
    const { status, body } = await rawRequest<AuthTokens>(
      '/auth/refresh',
      { method: 'POST', body: { refreshToken } },
      null,
    );
    if (status === 200 && body.ok) {
      await saveTokens(body.data);
      return true;
    }
    await clearTokens();
    return false;
  })();
  const result = await refreshing;
  refreshing = null;
  return result;
}

export async function request<T>(path: string, opts: RequestOptions = {}): Promise<ApiResponse<T>> {
  try {
    const token = opts.auth === true ? await getAccessToken() : null;
    let result = await rawRequest<T>(path, opts, token);

    if (result.status === 401 && opts.auth === true) {
      const ok = await refreshTokens();
      if (ok) {
        result = await rawRequest<T>(path, opts, await getAccessToken());
      }
    }
    return result.body;
  } catch (e) {
    const message = e instanceof Error ? e.message : 'network error';
    return { ok: false, error: { code: 'NETWORK_ERROR', message } };
  }
}
