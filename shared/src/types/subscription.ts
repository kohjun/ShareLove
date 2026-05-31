// 구독 (Step 8).

export type SubscriptionPlatform = 'ios' | 'android' | 'stub';

/** 앱 결제 후 영수증/토큰 검증 요청 */
export interface VerifySubscriptionInput {
  platform: SubscriptionPlatform;
  token: string;
}
