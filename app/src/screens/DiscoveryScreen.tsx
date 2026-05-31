// 디스커버 — Tinder 스타일 스와이프 덱. 호감/패스 + 매칭 성사 리빌.

import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import type { RevealedProfile } from '@sharelove/shared';

import { api } from '../api/endpoints';
import { MatchModal } from '../components/MatchModal';
import {
  CARD_H,
  CARD_W,
  SwipeCard,
  type SwipeCardHandle,
  type SwipeDirection,
} from '../components/SwipeCard';
import { colors, gradients, radius, shadow, spacing } from '../theme/theme';

interface DeckItem {
  matchId: string;
  commonTags: string[];
}

export function DiscoveryScreen(): JSX.Element {
  const [deck, setDeck] = useState<DeckItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<{ visible: boolean; revealed: RevealedProfile | null }>({
    visible: false,
    revealed: null,
  });
  const cardRef = useRef<SwipeCardHandle>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await api.listMatches();
    if (res.ok) {
      setDeck(
        res.data
          .filter((m) => m.status === 'pending' && m.myResponse === 'pending')
          .map((m) => ({ matchId: m.matchId, commonTags: m.hint.commonTags })),
      );
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSwipe = useCallback(
    async (dir: SwipeDirection) => {
      const card = deck[0];
      if (card === undefined) return;
      setDeck((prev) => prev.slice(1));
      void Haptics.impactAsync(
        dir === 'like' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light,
      );
      const res = await api.respondMatch(card.matchId, dir);
      if (res.ok && res.data.status === 'matched' && res.data.revealedProfile !== undefined) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setModal({ visible: true, revealed: res.data.revealedProfile });
      }
    },
    [deck],
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.brand}>ShareLove</Text>
        <Pressable onPress={() => void load()} hitSlop={10}>
          <Ionicons name="refresh" size={22} color={colors.inkSoft} />
        </Pressable>
      </View>

      <View style={styles.deck}>
        {loading ? (
          <ActivityIndicator color={colors.brand} size="large" />
        ) : deck.length === 0 ? (
          <Empty onRefresh={() => void load()} />
        ) : (
          <>
            {deck.length > 2 && <Ghost scale={0.9} translateY={24} />}
            {deck.length > 1 && <Ghost scale={0.95} translateY={12} />}
            <SwipeCard
              key={deck[0].matchId}
              ref={cardRef}
              commonTags={deck[0].commonTags}
              onSwipe={handleSwipe}
            />
          </>
        )}
      </View>

      {!loading && deck.length > 0 && (
        <View style={styles.actions}>
          <Pressable
            style={[styles.actionBtn, styles.passBtn]}
            onPress={() => cardRef.current?.swipe('pass')}
          >
            <Ionicons name="close" size={32} color={colors.pass} />
          </Pressable>
          <Pressable
            style={[styles.actionBtn, shadow.brand]}
            onPress={() => cardRef.current?.swipe('like')}
          >
            <LinearGradient
              colors={gradients.brand}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.likeFill}
            >
              <Ionicons name="heart" size={32} color={colors.white} />
            </LinearGradient>
          </Pressable>
        </View>
      )}

      <MatchModal
        visible={modal.visible}
        revealed={modal.revealed}
        onClose={() => setModal({ visible: false, revealed: null })}
      />
    </SafeAreaView>
  );
}

function Ghost({ scale, translateY }: { scale: number; translateY: number }): JSX.Element {
  return (
    <LinearGradient
      colors={gradients.mystery}
      start={{ x: 0.1, y: 0 }}
      end={{ x: 0.9, y: 1 }}
      style={[styles.ghost, { transform: [{ scale }, { translateY }] }]}
    />
  );
}

function Empty({ onRefresh }: { onRefresh: () => void }): JSX.Element {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyOrb}>
        <Ionicons name="sparkles-outline" size={34} color={colors.brand} />
      </View>
      <Text style={styles.emptyTitle}>아직 새로운 인연이 없어요</Text>
      <Text style={styles.emptySub}>
        위치를 켜고 잠시만 기다리면{'\n'}AI가 근처의 잘 맞는 분을 찾아드려요.
      </Text>
      <Pressable style={styles.emptyBtn} onPress={onRefresh}>
        <Text style={styles.emptyBtnText}>새로고침</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  brand: { fontSize: 22, fontWeight: '900', color: colors.brand, letterSpacing: -0.4 },
  deck: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  ghost: {
    position: 'absolute',
    width: CARD_W,
    height: CARD_H,
    borderRadius: radius.xl,
    opacity: 0.55,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.xl,
    paddingVertical: spacing.lg,
  },
  actionBtn: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
  },
  passBtn: { borderWidth: 1.5, borderColor: colors.line, ...shadow.soft },
  likeFill: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: { alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.xl },
  emptyOrb: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { fontSize: 20, fontWeight: '800', color: colors.ink },
  emptySub: { fontSize: 14, color: colors.muted, textAlign: 'center', lineHeight: 20 },
  emptyBtn: {
    marginTop: spacing.sm,
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.pill,
  },
  emptyBtnText: { color: colors.ink, fontWeight: '700' },
});
