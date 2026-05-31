// 프리미엄 페이월 — 혜택 + 구독 CTA (결제는 stub → 서버 검증 → tier 갱신).

import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

import { api } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import { purchasePremium } from '../services/purchases';
import { colors, gradients, radius, spacing } from '../theme/theme';

const BENEFITS = [
  'AI 매칭 알림 무제한',
  '매칭 우선순위 부스트',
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
  const { setUser } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubscribe = async (): Promise<void> => {
    setBusy(true);
    setError(null);
    const purchase = await purchasePremium();
    if (!purchase.ok) {
      setError(purchase.reason ?? '결제에 실패했어요.');
      setBusy(false);
      return;
    }
    const res = await api.verifySubscription({ platform: purchase.platform, token: purchase.token });
    setBusy(false);
    if (!res.ok) {
      setError(res.error.message);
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
            <Ionicons name="diamond" size={32} color={colors.white} />
          </View>
          <Text style={styles.title}>ShareLove PREMIUM</Text>
          <Text style={styles.subtitle}>더 빠르게, 더 잘 맞는 인연을 만나보세요</Text>

          <View style={styles.benefits}>
            {BENEFITS.map((b) => (
              <View key={b} style={styles.benefitRow}>
                <Ionicons name="checkmark-circle" size={20} color={colors.white} />
                <Text style={styles.benefitText}>{b}</Text>
              </View>
            ))}
          </View>

          {error !== null && <Text style={styles.error}>{error}</Text>}

          <Pressable style={styles.cta} onPress={() => void onSubscribe()} disabled={busy}>
            {busy ? (
              <ActivityIndicator color={colors.brand} />
            ) : (
              <Text style={styles.ctaText}>구독하고 프리미엄 시작</Text>
            )}
          </Pressable>
          <Text style={styles.note}>※ 개발 모드: 결제는 stub 입니다 (실 결제는 dev build + 스토어 연동 후).</Text>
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
  cta: {
    alignSelf: 'stretch',
    backgroundColor: colors.white,
    borderRadius: radius.pill,
    paddingVertical: 16,
    alignItems: 'center',
    minHeight: 54,
    justifyContent: 'center',
  },
  ctaText: { color: colors.brand, fontSize: 16, fontWeight: '800' },
  note: { color: 'rgba(255,255,255,0.75)', fontSize: 11, textAlign: 'center' },
});
