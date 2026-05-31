// 인앱 결제 추상화 — 실제 IAP(react-native-iap / RevenueCat)는 dev build + 스토어 설정 필요.
// MVP: stub. 운영 전환 시 purchasePremium 내부만 실제 결제 흐름으로 교체.

import type { SubscriptionPlatform } from '@sharelove/shared';

export interface PurchaseResult {
  ok: boolean;
  platform: SubscriptionPlatform;
  token: string;
  reason?: string;
}

export async function purchasePremium(): Promise<PurchaseResult> {
  // TODO(IAP): Platform.OS 별 requestSubscription → 영수증/구매토큰 반환으로 교체
  return { ok: true, platform: 'stub', token: `stub-receipt-${Date.now()}` };
}
