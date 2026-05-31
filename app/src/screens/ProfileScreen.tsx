// 프로필 — 내 정보 + 프리미엄 업그레이드 + 로그아웃.

import { type ReactNode, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import type { Gender } from '@sharelove/shared';

import { PaywallModal } from '../components/PaywallModal';
import { PrimaryButton } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { stopLocationTracking } from '../services/locationTracking';
import { colors, gradients, radius, shadow, spacing } from '../theme/theme';

const genderLabel = (g: Gender | null | undefined): string =>
  g === 'male' ? '남성' : g === 'female' ? '여성' : g === 'other' ? '기타' : '-';

function Row({
  icon,
  label,
  value,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
}): JSX.Element {
  return (
    <View style={styles.row}>
      <View style={styles.rowIcon}>
        <Ionicons name={icon} size={18} color={colors.brand} />
      </View>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

export function ProfileScreen(): JSX.Element {
  const { user, signOut } = useAuth();
  const [showPaywall, setShowPaywall] = useState(false);

  const onSignOut = async (): Promise<void> => {
    await stopLocationTracking();
    await signOut();
  };
  const name = user !== null && user.name.length > 0 ? user.name : '회원';
  const initial = name.length > 0 ? name[0] : '?';
  const premium = user?.subscriptionTier === 'premium';

  const content: ReactNode = (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initial}</Text>
        </View>
        <Text style={styles.name}>{name}</Text>
        <View style={styles.tierPill}>
          <Ionicons name={premium ? 'diamond' : 'sparkles'} size={12} color={colors.white} />
          <Text style={styles.tierText}>{premium ? 'PREMIUM' : 'FREE'}</Text>
        </View>
      </LinearGradient>

      <View style={styles.card}>
        <Row icon="location-outline" label="지역" value={user?.region ?? '-'} />
        <View style={styles.divider} />
        <Row icon="person-outline" label="성별" value={genderLabel(user?.gender)} />
      </View>

      {premium ? (
        <View style={styles.premiumNote}>
          <Ionicons name="diamond" size={16} color={colors.brand} />
          <Text style={styles.premiumNoteText}>프리미엄 이용 중 — 모든 기능이 열려 있어요.</Text>
        </View>
      ) : (
        <Pressable onPress={() => setShowPaywall(true)}>
          <LinearGradient
            colors={gradients.match}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.upgrade}
          >
            <Ionicons name="diamond" size={22} color={colors.white} />
            <View style={styles.upgradeBody}>
              <Text style={styles.upgradeTitle}>프리미엄으로 업그레이드</Text>
              <Text style={styles.upgradeSub}>무제한 알림 · AI 코치 · 데이트 추천</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="rgba(255,255,255,0.9)" />
          </LinearGradient>
        </Pressable>
      )}

      <PrimaryButton title="로그아웃" onPress={() => void onSignOut()} />
    </ScrollView>
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {content}
      <PaywallModal visible={showPaywall} onClose={() => setShowPaywall(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.xl, gap: spacing.lg },
  hero: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xxl,
    borderRadius: radius.xl,
    ...shadow.brand,
  },
  avatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: 'rgba(255,255,255,0.25)',
    borderWidth: 3,
    borderColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: colors.white, fontSize: 38, fontWeight: '800' },
  name: { color: colors.white, fontSize: 24, fontWeight: '800' },
  tierPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.22)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  tierText: { color: colors.white, fontSize: 12, fontWeight: '800', letterSpacing: 0.5 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.sm,
    ...shadow.soft,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: { flex: 1, fontSize: 15, color: colors.inkSoft, fontWeight: '500' },
  rowValue: { fontSize: 15, color: colors.ink, fontWeight: '700' },
  divider: { height: 1, backgroundColor: colors.line, marginLeft: 60 },
  upgrade: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    ...shadow.brand,
  },
  upgradeBody: { flex: 1, gap: 2 },
  upgradeTitle: { color: colors.white, fontSize: 16, fontWeight: '800' },
  upgradeSub: { color: 'rgba(255,255,255,0.9)', fontSize: 12 },
  premiumNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  premiumNoteText: { color: colors.inkSoft, fontSize: 14, fontWeight: '600' },
});
