// 프리미엄 페이월 — RevenueCat 결제와 서버 entitlement 검증.

import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

import { api } from '../api/endpoints';
import { config } from '../config/env';
import { useAuth } from '../context/AuthContext';
import {
  getSubscriptionPrices,
  purchaseSubscription,
  restoreSubscriptions,
} from '../services/purchases';
import { colors, gradients, radius, spacing } from '../theme/theme';

const BENEFITS = [
  'AI 매칭 알림 무제한',
  '동시 매칭 및 대화 제한 해제',
  '채팅 내 AI 대화 주제 코치',
  '데이트 장소 AI 추천 + 지도 연결',
];

export function PaywallModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}): JSX.Element {
  const { user, setUser } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [prices, setPrices] = useState({ premium: '', vip: '' });

  useEffect(() => {
    if (!visible || user === null) return;
    void getSubscriptionPrices(user.id)
      .then(setPrices)
      .catch(() => setPrices({ premium: '', vip: '' }));
  }, [user, visible]);

  const onSubscribe = async (tier: 'premium' | 'vip'): Promise<void> => {
    if (user === null) return;
    setBusy(true);
    setError(null);
    const purchase = await purchaseSubscription(tier, user.id);
    if (!purchase.ok) {
      setBusy(false);
      if (!purchase.canceled) setError(purchase.reason ?? '결제를 완료하지 못했습니다.');
      return;
    }
    const res = await api.syncSubscription();
    setBusy(false);
    if (!res.ok) {
      setError(res.error.message);
      return;
    }
    const entitled =
      res.data.subscriptionTier === tier ||
      (tier === 'premium' && res.data.subscriptionTier === 'vip');
    if (!entitled) {
      setError('스토어 구독 권한을 확인하지 못했습니다. 구매 복원 후 다시 시도해 주세요.');
      return;
    }
    setUser(res.data);
    onClose();
  };

  const onRestore = async (): Promise<void> => {
    if (user === null) return;
    setBusy(true);
    setError(null);
    const restored = await restoreSubscriptions(user.id);
    if (!restored.ok) {
      setBusy(false);
      setError(restored.reason ?? '구매 복원에 실패했습니다.');
      return;
    }
    const res = await api.syncSubscription();
    setBusy(false);
    if (!res.ok) {
      setError(res.error.message);
      return;
    }
    if (res.data.subscriptionTier === 'free') {
      setError('복원할 수 있는 활성 구독을 찾지 못했습니다.');
      return;
    }
    setUser(res.data);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <LinearGradient
          colors={gradients.match}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.sheet}
        >
          <Pressable style={styles.close} onPress={onClose} hitSlop={10}>
            <Ionicons name="close" size={24} color="rgba(255,255,255,0.9)" />
          </Pressable>

          <View style={styles.crown}>
            <Ionicons name="star" size={32} color={colors.white} />
          </View>
          <Text style={styles.title}>ShareLove MEMBERSHIP</Text>
          <Text style={styles.subtitle}>인연을 더 빠르고 똑똑하게 만나보세요</Text>

          <View style={styles.benefits}>
            {BENEFITS.map((b) => (
              <View key={b} style={styles.benefitRow}>
                <Ionicons name="checkmark-circle" size={20} color={colors.white} />
                <Text style={styles.benefitText}>{b}</Text>
              </View>
            ))}
            <View style={styles.benefitRow}>
              <Ionicons name="checkmark-circle" size={20} color={colors.white} />
              <Text style={styles.benefitText}>VIP 전용: 반경 3km 매칭 확장 및 가상 위치 이동</Text>
            </View>
          </View>

          {error !== null && <Text style={styles.error}>{error}</Text>}

          <View style={styles.ctaRow}>
            <Pressable style={styles.cta} onPress={() => void onSubscribe('premium')} disabled={busy}>
              {busy ? (
                <ActivityIndicator color={colors.brand} />
              ) : (
                <Text style={styles.ctaText}>
                  Premium 월간{prices.premium.length > 0 ? ` · ${prices.premium}` : ''}
                </Text>
              )}
            </Pressable>
            <Pressable style={[styles.cta, styles.ctaVip]} onPress={() => void onSubscribe('vip')} disabled={busy}>
              {busy ? (
                <ActivityIndicator color={colors.white} />
              ) : (
                <Text style={[styles.ctaText, styles.ctaTextVip]}>
                  VIP 월간{prices.vip.length > 0 ? ` · ${prices.vip}` : ''}
                </Text>
              )}
            </Pressable>
          </View>
          <Pressable onPress={() => void onRestore()} disabled={busy}>
            <Text style={styles.restore}>구매 복원</Text>
          </Pressable>
          <Text style={styles.note}>
            월간 자동 갱신 구독이며 현재 기간 종료 24시간 전까지 스토어 계정 설정에서
            해지할 수 있습니다.
          </Text>
          <View style={styles.legalLinks}>
            <Pressable onPress={() => void Linking.openURL(config.legal.termsUrl)}>
              <Text style={styles.legalLink}>이용약관</Text>
            </Pressable>
            <Pressable onPress={() => void Linking.openURL(config.legal.privacyUrl)}>
              <Text style={styles.legalLink}>개인정보처리방침</Text>
            </Pressable>
          </View>
        </LinearGradient>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: spacing.xl,
    paddingBottom: spacing.xxl,
    alignItems: 'center',
    gap: spacing.md,
  },
  close: { position: 'absolute', top: spacing.lg, right: spacing.lg, zIndex: 2 },
  crown: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.sm,
  },
  title: { color: colors.white, fontSize: 24, fontWeight: '900', letterSpacing: 0.3 },
  subtitle: { color: 'rgba(255,255,255,0.9)', fontSize: 14 },
  benefits: { alignSelf: 'stretch', gap: spacing.sm, marginVertical: spacing.md },
  benefitRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  benefitText: { color: colors.white, fontSize: 15, fontWeight: '500' },
  error: { color: '#FFE0E6', fontSize: 13 },
  ctaRow: {
    alignSelf: 'stretch',
    gap: spacing.sm,
  },
  cta: {
    alignSelf: 'stretch',
    backgroundColor: colors.white,
    borderRadius: radius.pill,
    paddingVertical: 14,
    alignItems: 'center',
    minHeight: 50,
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  ctaVip: {
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    borderWidth: 1.5,
    borderColor: colors.white,
  },
  ctaText: { color: colors.brand, fontSize: 15, fontWeight: '800' },
  ctaTextVip: { color: colors.white },
  note: { color: 'rgba(255,255,255,0.75)', fontSize: 11, textAlign: 'center', marginTop: spacing.xs },
  restore: {
    color: colors.white,
    fontSize: 13,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  legalLinks: { flexDirection: 'row', gap: spacing.lg },
  legalLink: {
    color: colors.white,
    fontSize: 11,
    textDecorationLine: 'underline',
  },
});
