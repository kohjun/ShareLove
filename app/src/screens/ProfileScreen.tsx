// 프로필 — 내 정보 + 프리미엄 업그레이드 + 로그아웃.

import { type ReactNode, useState } from 'react';
import {
  Alert,
  Image,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import type { Gender } from '@sharelove/shared';

import { PaywallModal } from '../components/PaywallModal';
import { BlockedUsersModal } from '../components/BlockedUsersModal';
import { EditProfileModal } from '../components/EditProfileModal';
import { MatchSettingsModal } from '../components/MatchSettingsModal';
import { PrimaryButton } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/endpoints';
import { config } from '../config/env';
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
  const { user, signOut, setUser } = useAuth();
  const [showPaywall, setShowPaywall] = useState(false);
  const [showBlockedUsers, setShowBlockedUsers] = useState(false);
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [showMatchSettings, setShowMatchSettings] = useState(false);
  const [teleportActive, setTeleportActive] = useState(false);

  const onSignOut = async (): Promise<void> => {
    await signOut();
  };

  const onDeleteAccount = (): void => {
    Alert.alert(
      '계정 삭제',
      '프로필, 매칭, 채팅 등 계정 데이터가 삭제됩니다. 안전 및 법적 의무를 위한 신고 기록은 계정 식별자를 분리해 개인정보처리방침에 따라 보관될 수 있습니다. 활성 구독은 App Store 또는 Google Play에서 별도로 해지해야 합니다.',
      [
        { text: '취소', style: 'cancel' },
        {
          text: '영구 삭제',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              const res = await api.deleteAccount();
              if (!res.ok) {
                Alert.alert('계정 삭제 실패', res.error.message);
                return;
              }
              await signOut();
            })();
          },
        },
      ],
    );
  };

  const openSubscriptionManagement = (): void => {
    const url =
      Platform.OS === 'ios'
        ? 'https://apps.apple.com/account/subscriptions'
        : 'https://play.google.com/store/account/subscriptions?package=com.sharelove.app';
    void Linking.openURL(url);
  };

  const onTeleport = async (lat: number, lng: number, name: string): Promise<void> => {
    const res = await api.teleportLocation({ lat, lng });
    if (res.ok) {
      setTeleportActive(true);
      Alert.alert('가상 위치 설정 완료', `${name}으로 위치가 이동되었습니다.`);
    } else {
      Alert.alert('설정 실패', res.error.message);
    }
  };

  const onCancelTeleport = async (): Promise<void> => {
    const res = await api.cancelTeleport();
    if (res.ok) {
      setTeleportActive(false);
      Alert.alert('가상 위치 해제', '가상 위치 설정이 해제되었습니다.');
    } else {
      Alert.alert('해제 실패', res.error.message);
    }
  };

  const onAiConsentSettings = (): void => {
    if (user?.aiConsentVersion !== config.aiConsentVersion) {
      if (config.legal.privacyUrl.length > 0) {
        void Linking.openURL(config.legal.privacyUrl);
      }
      return;
    }
    Alert.alert(
      '외부 AI 데이터 사용 동의 철회',
      '철회하면 Anthropic Claude로 새로운 데이터를 보내지 않습니다. 규칙 기반 추천은 계속 사용할 수 있습니다.',
      [
        { text: '취소', style: 'cancel' },
        {
          text: '동의 철회',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              const res = await api.setAiConsent(false, config.aiConsentVersion);
              if (!res.ok) {
                Alert.alert('철회 실패', res.error.message);
                return;
              }
              setUser(res.data);
              Alert.alert('동의 철회 완료', '외부 AI 데이터 전송이 중단되었습니다.');
            })();
          },
        },
      ],
    );
  };

  const name = user !== null && user.name.length > 0 ? user.name : '회원';
  const initial = name.length > 0 ? name[0] : '?';
  const premium = user?.subscriptionTier === 'premium' || user?.subscriptionTier === 'vip';
  const isVip = user?.subscriptionTier === 'vip';
  const tierLabel = user?.subscriptionTier === 'vip' ? 'VIP' : (user?.subscriptionTier === 'premium' ? 'PREMIUM' : 'FREE');

  const content: ReactNode = (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
        <View style={styles.avatar}>
          {user?.profileImageUrl !== null && user?.profileImageUrl !== undefined ? (
            <Image source={{ uri: user.profileImageUrl }} style={styles.avatarImage} />
          ) : (
            <Text style={styles.avatarText}>{initial}</Text>
          )}
        </View>
        <Text style={styles.name}>{name}</Text>
        <View style={styles.tierPill}>
          <Ionicons name={premium ? 'star' : 'flash'} size={12} color={colors.white} />
          <Text style={styles.tierText}>{tierLabel}</Text>
        </View>
      </LinearGradient>

      <View style={styles.card}>
        <Row icon="location-outline" label="지역" value={user?.region ?? '-'} />
        <View style={styles.divider} />
        <Row icon="person-outline" label="성별" value={genderLabel(user?.gender)} />
      </View>

      <Pressable style={styles.editProfileButton} onPress={() => setShowEditProfile(true)}>
        <Ionicons name="create-outline" size={17} color={colors.brand} />
        <Text style={styles.editProfileText}>프로필 수정</Text>
      </Pressable>
      <Pressable style={styles.editProfileButton} onPress={() => setShowMatchSettings(true)}>
        <Ionicons name="options-outline" size={17} color={colors.brand} />
        <Text style={styles.editProfileText}>관심사 및 매칭 조건</Text>
      </Pressable>

      {isVip && (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>VIP 가상 위치 이동 (Teleport)</Text>
          <View style={styles.teleportRow}>
            <Pressable style={styles.teleportBtn} onPress={() => void onTeleport(37.4979, 127.0276, '강남역')}>
              <Text style={styles.teleportBtnText}>강남역</Text>
            </Pressable>
            <Pressable style={styles.teleportBtn} onPress={() => void onTeleport(37.5568, 126.9238, '홍대입구역')}>
              <Text style={styles.teleportBtnText}>홍대입구</Text>
            </Pressable>
            <Pressable style={[styles.teleportBtn, styles.teleportCancelBtn]} onPress={() => void onCancelTeleport()}>
              <Text style={styles.teleportCancelBtnText}>해제</Text>
            </Pressable>
          </View>
          {teleportActive && (
            <Text style={styles.teleportStatus}>🟢 가상 위치 이동 모드가 활성화되어 있습니다.</Text>
          )}
        </View>
      )}

      {premium ? (
        <View style={styles.premiumNote}>
          <Ionicons name="star" size={16} color={colors.brand} />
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
            <Ionicons name="star" size={22} color={colors.white} />
            <View style={styles.upgradeBody}>
              <Text style={styles.upgradeTitle}>프리미엄으로 업그레이드</Text>
              <Text style={styles.upgradeSub}>무제한 알림 · AI 코치 · 데이트 추천</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="rgba(255,255,255,0.9)" />
          </LinearGradient>
        </Pressable>
      )}

      <View style={styles.linksCard}>
        <Pressable onPress={() => void Linking.openURL(config.legal.termsUrl)}>
          <Text style={styles.linkText}>이용약관</Text>
        </Pressable>
        <Pressable onPress={() => void Linking.openURL(config.legal.privacyUrl)}>
          <Text style={styles.linkText}>개인정보처리방침</Text>
        </Pressable>
        <Pressable onPress={() => void Linking.openURL(config.legal.communityGuidelinesUrl)}>
          <Text style={styles.linkText}>커뮤니티 가이드</Text>
        </Pressable>
        <Pressable onPress={() => void Linking.openURL(config.legal.supportUrl)}>
          <Text style={styles.linkText}>고객지원</Text>
        </Pressable>
        <Pressable onPress={() => void Linking.openURL(config.legal.accountDeletionUrl)}>
          <Text style={styles.linkText}>웹 계정 삭제 안내</Text>
        </Pressable>
        <Pressable onPress={openSubscriptionManagement}>
          <Text style={styles.linkText}>스토어 구독 관리</Text>
        </Pressable>
        <Pressable onPress={() => setShowBlockedUsers(true)}>
          <Text style={styles.linkText}>차단 사용자 관리</Text>
        </Pressable>
        <Pressable onPress={onAiConsentSettings}>
          <Text style={styles.linkText}>
            {user?.aiConsentVersion === config.aiConsentVersion
              ? '외부 AI 동의 철회'
              : '외부 AI 데이터 안내'}
          </Text>
        </Pressable>
      </View>

      <PrimaryButton title="로그아웃" onPress={() => void onSignOut()} />
      <Pressable style={styles.deleteButton} onPress={onDeleteAccount}>
        <Text style={styles.deleteButtonText}>계정 영구 삭제</Text>
      </Pressable>
    </ScrollView>
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {content}
      <PaywallModal visible={showPaywall} onClose={() => setShowPaywall(false)} />
      <BlockedUsersModal
        visible={showBlockedUsers}
        onClose={() => setShowBlockedUsers(false)}
      />
      <MatchSettingsModal
        visible={showMatchSettings}
        onClose={() => setShowMatchSettings(false)}
      />
      {user !== null && (
        <EditProfileModal
          visible={showEditProfile}
          user={user}
          onClose={() => setShowEditProfile(false)}
          onSaved={setUser}
        />
      )}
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
  avatarImage: { width: '100%', height: '100%', borderRadius: 48 },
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
  editProfileButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
  },
  editProfileText: { color: colors.brand, fontSize: 14, fontWeight: '700' },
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
  sectionTitle: { fontSize: 15, fontWeight: '700', color: colors.ink, padding: spacing.md, paddingBottom: spacing.xs },
  teleportRow: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.md, paddingBottom: spacing.md, paddingTop: spacing.xs },
  teleportBtn: { flex: 1, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, paddingVertical: 10, alignItems: 'center', justifyContent: 'center' },
  teleportBtnText: { color: colors.brand, fontSize: 13, fontWeight: '700' },
  teleportCancelBtn: { backgroundColor: '#FFE6EB' },
  teleportCancelBtnText: { color: colors.brand, fontSize: 13, fontWeight: '700' },
  teleportStatus: { fontSize: 12, color: '#FF4D6A', fontWeight: '600', paddingHorizontal: spacing.md, paddingBottom: spacing.md, marginTop: -spacing.xs },
  deleteButton: {
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  deleteButtonText: {
    color: colors.muted,
    fontSize: 13,
    textDecorationLine: 'underline',
  },
  linksCard: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.lg,
    paddingVertical: spacing.sm,
  },
  linkText: {
    color: colors.inkSoft,
    fontSize: 13,
    textDecorationLine: 'underline',
  },
});
