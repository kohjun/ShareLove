// 화면 6 — 결제 권한을 확정한 뒤 온보딩을 완료한다.

import { useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { api } from '../../api/endpoints';
import { Caption, ErrorText, PrimaryButton, Screen, Title } from '../../components/ui';
import { config } from '../../config/env';
import { useAuth } from '../../context/AuthContext';
import type { OnboardingStackParamList } from '../../navigation/types';
import { getSubscriptionPrices, purchaseSubscription } from '../../services/purchases';
import { colors, gradients, radius, shadow, spacing } from '../../theme/theme';

type Props = NativeStackScreenProps<OnboardingStackParamList, 'Subscription'>;

type SubscriptionTier = 'free' | 'premium' | 'vip';

interface TierCardProps {
  id: SubscriptionTier;
  title: string;
  price: string;
  subtitle: string;
  benefits: string[];
  selected: boolean;
  onSelect: () => void;
  recommended?: boolean;
}

function TierCard({
  id,
  title,
  price,
  subtitle,
  benefits,
  selected,
  onSelect,
  recommended,
}: TierCardProps): JSX.Element {
  const isVip = id === 'vip';
  const isPremium = id === 'premium';

  return (
    <Pressable
      onPress={onSelect}
      style={[
        styles.card,
        isVip && styles.cardVipBg,
        selected
          ? (isVip ? styles.cardBorderVip : isPremium ? styles.cardBorderPremium : styles.cardBorderFree)
          : styles.cardBorderDefault,
        selected && shadow.soft,
      ]}
    >
      {recommended && (
        <LinearGradient
          colors={gradients.brand}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.badge}
        >
          <Text style={styles.badgeText}>RECOMMENDED</Text>
        </LinearGradient>
      )}
      <View style={styles.cardHeader}>
        <View style={styles.titleRow}>
          <Text style={[styles.cardTitle, isVip && styles.textWhite]}>{title}</Text>
          {selected && (
            <Ionicons
              name="checkmark-circle"
              size={20}
              color={isVip ? colors.gold : colors.brand}
            />
          )}
        </View>
        <Text style={[styles.cardPrice, isVip && styles.textGold]}>{price}</Text>
        <Text style={[styles.cardSubtitle, isVip && styles.textWhiteMuted]}>{subtitle}</Text>
      </View>
      <View style={[styles.divider, isVip && styles.dividerVip]} />
      <View style={styles.benefitsList}>
        {benefits.map((b, i) => (
          <View key={i} style={styles.benefitRow}>
            <Ionicons
              name="checkmark"
              size={16}
              color={isVip ? colors.gold : selected ? colors.brand : colors.muted}
            />
            <Text style={[styles.benefitText, isVip && styles.textWhiteSoft]}>{b}</Text>
          </View>
        ))}
      </View>
    </Pressable>
  );
}

export function SubscriptionScreen({ route }: Props): JSX.Element {
  const { preferencesData } = route.params;
  const { user, setUser } = useAuth();
  const [selectedTier, setSelectedTier] = useState<SubscriptionTier>('premium');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [prices, setPrices] = useState({ premium: '가격 불러오는 중', vip: '가격 불러오는 중' });

  useEffect(() => {
    if (user === null) return;
    void getSubscriptionPrices(user.id)
      .then(setPrices)
      .catch(() => setPrices({ premium: '스토어 가격', vip: '스토어 가격' }));
  }, [user]);

  const onStart = async (): Promise<void> => {
    setBusy(true);
    setError(null);
    try {
      // 유료 선택은 결제 취소 시 온보딩이 완료되지 않도록 권한부터 확정한다.
      if (selectedTier !== 'free') {
        if (user === null) {
          setError('로그인 정보를 확인하지 못했습니다.');
          setBusy(false);
          return;
        }

        let synced = await api.syncSubscription();
        const alreadyEntitled =
          synced.ok &&
          (synced.data.subscriptionTier === selectedTier ||
            (selectedTier === 'premium' && synced.data.subscriptionTier === 'vip'));

        if (!alreadyEntitled) {
          const purchase = await purchaseSubscription(selectedTier, user.id);
          if (!purchase.ok) {
            if (!purchase.canceled) setError(purchase.reason ?? '결제를 완료하지 못했습니다.');
            setBusy(false);
            return;
          }
          synced = await api.syncSubscription();
        }

        if (
          !synced.ok ||
          (synced.data.subscriptionTier !== selectedTier &&
            !(selectedTier === 'premium' && synced.data.subscriptionTier === 'vip'))
        ) {
          setError(
            synced.ok
              ? '스토어 구독 권한을 확인하지 못했습니다. 구매 복원 후 다시 시도해 주세요.'
              : synced.error.message,
          );
          setBusy(false);
          return;
        }
      }

      const prefRes = await api.setPreferences(preferencesData);
      if (!prefRes.ok) {
        setError(prefRes.error.message);
        setBusy(false);
        return;
      }

      setUser(prefRes.data);
    } catch {
      setError('서버 연동 중 에러가 발생했습니다. 다시 시도해 주세요.');
      setBusy(false);
    }
  };

  const getButtonTitle = (): string => {
    if (selectedTier === 'free') return 'Free로 시작하기';
    if (selectedTier === 'premium') return `Premium 시작 (${prices.premium})`;
    return `VIP 시작 (${prices.vip})`;
  };

  return (
    <Screen>
      <Title>멤버십 선택</Title>
      <Caption>어울리는 혜택으로 인연을 더 효율적으로 만나보세요.</Caption>

      <View style={styles.cardsContainer}>
        <TierCard
          id="free"
          title="Free"
          price="₩0"
          subtitle="서로에게만 집중하는 1:1 매칭 요금제"
          selected={selectedTier === 'free'}
          onSelect={() => setSelectedTier('free')}
          benefits={[
            '기본 프로필 노출 & 카드 스와이프',
            '1:1 매칭 집중 제한 (대화방 나가야 재매칭)',
            '하루 최대 3회 매칭 후보 알림',
            '반경 500m 내 매칭',
          ]}
        />

        <TierCard
          id="premium"
          title="Premium"
          price={`${prices.premium} / 월`}
          subtitle="대화 무제한 & AI 코칭 혜택"
          selected={selectedTier === 'premium'}
          onSelect={() => setSelectedTier('premium')}
          recommended
          benefits={[
            '동시 대화방 무제한 개설',
            'AI 실시간 대화 주제 코치',
            '날씨/시간대 연동 데이트 장소 AI 추천',
            '반경 500m 내 매칭',
          ]}
        />

        <TierCard
          id="vip"
          title="VIP"
          price={`${prices.vip} / 월`}
          subtitle="가상 위치 텔레포트 기능 포함"
          selected={selectedTier === 'vip'}
          onSelect={() => setSelectedTier('vip')}
          benefits={[
            'Premium의 모든 대화 혜택 포함',
            '가상 위치 텔레포트 이동 (강남역/홍대 등)',
            '확장 매칭 검색 반경 3km 적용',
          ]}
        />
      </View>

      <ErrorText message={error} />
      
      <View style={styles.btnPadding}>
        <PrimaryButton
          title={getButtonTitle()}
          onPress={() => void onStart()}
          loading={busy}
        />
        <Text style={styles.note}>
          Premium과 VIP는 월간 자동 갱신 구독입니다. 현재 기간 종료 24시간 전까지
          스토어 계정 설정에서 해지할 수 있습니다.
        </Text>
        <View style={styles.legalLinks}>
          <Pressable onPress={() => void Linking.openURL(config.legal.termsUrl)}>
            <Text style={styles.legalLink}>이용약관</Text>
          </Pressable>
          <Pressable onPress={() => void Linking.openURL(config.legal.privacyUrl)}>
            <Text style={styles.legalLink}>개인정보처리방침</Text>
          </Pressable>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  cardsContainer: {
    gap: spacing.lg,
    marginVertical: spacing.md,
  },
  card: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    padding: spacing.lg,
    borderWidth: 2,
    borderColor: 'transparent',
    position: 'relative',
  },
  cardVipBg: {
    backgroundColor: '#1E1E28',
  },
  cardBorderDefault: {
    borderColor: colors.line,
  },
  cardBorderFree: {
    borderColor: colors.muted,
  },
  cardBorderPremium: {
    borderColor: colors.brand,
  },
  cardBorderVip: {
    borderColor: colors.gold,
  },
  badge: {
    position: 'absolute',
    top: -12,
    right: 16,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.sm,
  },
  badgeText: {
    color: colors.white,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  cardHeader: {
    gap: spacing.xs,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.ink,
  },
  cardPrice: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.brand,
  },
  cardSubtitle: {
    fontSize: 13,
    color: colors.inkSoft,
    lineHeight: 16,
  },
  divider: {
    height: 1,
    backgroundColor: colors.line,
    marginVertical: spacing.md,
  },
  dividerVip: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
  },
  benefitsList: {
    gap: spacing.sm,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  benefitText: {
    fontSize: 13,
    color: colors.inkSoft,
    fontWeight: '500',
  },
  textWhite: {
    color: colors.white,
  },
  textGold: {
    color: colors.gold,
  },
  textWhiteMuted: {
    color: 'rgba(255, 255, 255, 0.5)',
  },
  textWhiteSoft: {
    color: 'rgba(255, 255, 255, 0.85)',
  },
  btnPadding: {
    paddingBottom: spacing.xl,
    gap: spacing.sm,
  },
  note: {
    color: colors.muted,
    fontSize: 11,
    textAlign: 'center',
  },
  legalLinks: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.lg,
  },
  legalLink: {
    color: colors.inkSoft,
    fontSize: 11,
    textDecorationLine: 'underline',
  },
});
