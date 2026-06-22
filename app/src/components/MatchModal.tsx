// "It's a Match" 풀스크린 리빌 — 프리미엄 그라데이션.

import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import type { RevealedProfile } from '@sharelove/shared';

import { colors, gradients, radius, spacing } from '../theme/theme';

function Avatar({ uri, initial }: { uri: string | null; initial: string }): JSX.Element {
  return (
    <View style={styles.avatar}>
      {uri !== null ? (
        <Image source={{ uri }} style={styles.avatarImg} />
      ) : (
        <Text style={styles.avatarInitial}>{initial}</Text>
      )}
    </View>
  );
}

const tagLabel = (t: string): string => (t.includes(':') ? t.split(':')[1] : t);

export function MatchModal({
  visible,
  revealed,
  onClose,
  onStartChat,
}: {
  visible: boolean;
  revealed: RevealedProfile | null;
  onClose: () => void;
  onStartChat: () => void;
}): JSX.Element {
  const name = revealed?.name ?? '상대';
  const initial = name.length > 0 ? name[0] : '?';
  const meta = [revealed?.ageBand, revealed?.region].filter(
    (item): item is string => item !== undefined,
  );

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <LinearGradient colors={gradients.match} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.fill}>
        <View style={styles.content}>
          <Text style={styles.matchTitle}>It&apos;s a Match!</Text>
          <Text style={styles.subtitle}>서로 호감을 표시했어요 💞</Text>

          <View style={styles.avatars}>
            <Avatar uri={null} initial="나" />
            <View style={styles.heartWrap}>
              <Ionicons name="heart" size={26} color={colors.brand} />
            </View>
            <Avatar uri={revealed?.profileImageUrl ?? null} initial={initial} />
          </View>

          <Text style={styles.name}>{name}</Text>

          {meta.length > 0 && (
            <View style={styles.metaRow}>
              {meta.map((item) => (
                <View key={item} style={styles.metaChip}>
                  <Text style={styles.metaText}>{item}</Text>
                </View>
              ))}
            </View>
          )}

          {revealed !== null && revealed.commonTags.length > 0 && (
            <View style={styles.tags}>
              {revealed.commonTags.slice(0, 5).map((t) => (
                <View key={t} style={styles.tag}>
                  <Text style={styles.tagText}>{tagLabel(t)}</Text>
                </View>
              ))}
            </View>
          )}

          <View style={styles.actions}>
            <Pressable style={styles.cta} onPress={onStartChat}>
              <Text style={styles.ctaText}>대화 시작하기</Text>
            </Pressable>
            <Pressable onPress={onClose} style={styles.ghostBtn}>
              <Text style={styles.ghost}>계속 둘러보기</Text>
            </Pressable>
          </View>

        </View>
      </LinearGradient>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  content: { alignItems: 'center', gap: spacing.lg, width: '100%' },
  matchTitle: {
    color: colors.white,
    fontSize: 44,
    fontWeight: '900',
    letterSpacing: -1,
    fontStyle: 'italic',
  },
  subtitle: { color: 'rgba(255,255,255,0.92)', fontSize: 16, fontWeight: '500' },
  avatars: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginVertical: spacing.lg },
  avatar: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderWidth: 3,
    borderColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: { width: '100%', height: '100%' },
  avatarInitial: { color: colors.white, fontSize: 36, fontWeight: '800' },
  heartWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: -10,
    zIndex: 2,
  },
  name: { color: colors.white, fontSize: 24, fontWeight: '800' },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.sm },
  metaChip: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  metaText: { color: colors.white, fontSize: 12, fontWeight: '700' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'center' },
  tag: {
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderRadius: radius.pill,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  tagText: { color: colors.white, fontSize: 13, fontWeight: '600' },
  actions: { width: '100%', gap: spacing.sm, marginTop: spacing.lg },
  cta: {
    backgroundColor: colors.white,
    borderRadius: radius.pill,
    paddingVertical: 16,
    alignItems: 'center',
  },
  ctaText: { color: colors.brand, fontSize: 16, fontWeight: '800' },
  ghostBtn: { paddingVertical: 12, alignItems: 'center' },
  ghost: { color: colors.white, fontSize: 15, fontWeight: '600' },
});
