// 공통 API 응답 봉투(envelope) — server REST 응답 표준 형태

export interface ApiSuccess<T> {
  ok: true;
  data: T;
}

export interface ApiError {
  ok: false;
  error: {
    code: string;
    message: string;
  };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError;

/** 인증 토큰 응답 (Firebase Phone Auth → JWT 교환, Step 2) */
export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}
