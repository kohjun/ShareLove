// 매칭 목록 — 성사된 상대 카드. 채팅은 Step 6.

import { useCallback, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import type { MatchStateView } from '@sharelove/shared';

import { api } from '../api/endpoints';
import type { MatchesStackParamList } from '../navigation/types';
import { colors, radius, shadow, spacing } from '../theme/theme';

const tagLabel = (t: string): string => (t.includes(':') ? t.split(':')[1] : t);

type Props = NativeStackScreenProps<MatchesStackParamList, 'MatchesList'>;

export function MatchesScreen({ navigation }: Props): JSX.Element {
  const [matches, setMatches] = useState<MatchStateView[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await api.listMatches();
    if (res.ok) setMatches(res.data.filter((m) => m.status === 'matched'));
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Text style={styles.title}>내 매칭</Text>
      {loading ? (
        <ActivityIndicator color={colors.brand} size="large" style={styles.loader} />
      ) : matches.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="heart-outline" size={40} color={colors.faint} />
          <Text style={styles.emptyText}>아직 매칭된 상대가 없어요.{'\n'}디스커버에서 호감을 표시해보세요.</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
          {matches.map((m) => {
            const name = m.revealedProfile?.name ?? '상대';
            const photo = m.revealedProfile?.profileImageUrl ?? null;
            const meta = [m.revealedProfile?.ageBand, m.revealedProfile?.region]
              .filter((item): item is string => item !== undefined)
              .join(' · ');
            return (
              <Pressable
                key={m.matchId}
                style={styles.row}
                onPress={() =>
                  navigation.navigate('Chat', {
                    matchId: m.matchId,
                    name,
                    reportedUserId: m.revealedProfile?.userId ?? '',
                  })
                }
              >
                <View style={styles.avatar}>
                  {photo !== null ? (
                    <Image source={{ uri: photo }} style={styles.avatarImg} />
                  ) : (
                    <Text style={styles.avatarInitial}>{name.length > 0 ? name[0] : '?'}</Text>
                  )}
                </View>
                <View style={styles.rowBody}>
                  <Text style={styles.name}>{name}</Text>
                  {meta.length > 0 && (
                    <Text style={styles.meta} numberOfLines={1}>
                      {meta}
                    </Text>
                  )}
                  <Text style={styles.tags} numberOfLines={1}>
                    {(m.revealedProfile?.commonTags ?? m.hint.commonTags).map(tagLabel).join(' · ')}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={colors.faint} />
              </Pressable>
            );
          })}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.ink,
    letterSpacing: -0.4,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  loader: { marginTop: spacing.xxl },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  emptyText: { color: colors.muted, textAlign: 'center', lineHeight: 20 },
  list: { padding: spacing.xl, gap: spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    ...shadow.soft,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: { width: '100%', height: '100%' },
  avatarInitial: { color: colors.white, fontSize: 22, fontWeight: '800' },
  rowBody: { flex: 1, gap: 3 },
  name: { fontSize: 17, fontWeight: '700', color: colors.ink },
  meta: { fontSize: 12, color: colors.inkSoft, fontWeight: '600' },
  tags: { fontSize: 13, color: colors.muted },
  soon: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  soonText: { fontSize: 11, fontWeight: '700', color: colors.muted },
});
