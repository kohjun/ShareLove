// 데이트 장소 추천 시트 (프리미엄). 카드 + 카카오/네이버 지도 딥링크.

import { ActivityIndicator, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { DateRecommendationCard } from '@sharelove/shared';

import { colors, radius, shadow, spacing } from '../theme/theme';

export function DateRecsModal({
  visible,
  items,
  loading,
  onClose,
}: {
  visible: boolean;
  items: DateRecommendationCard[];
  loading: boolean;
  onClose: () => void;
}): JSX.Element {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text style={styles.title}>데이트 장소 추천 💛</Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={24} color={colors.muted} />
            </Pressable>
          </View>

          {loading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator color={colors.brand} />
              <Text style={styles.loadingText}>두 분께 어울리는 곳을 찾는 중…</Text>
            </View>
          ) : (
            <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
              {items.map((it, i) => (
                <View key={`${i}-${it.title}`} style={styles.card}>
                  <View style={styles.cardHead}>
                    <Text style={styles.cardTitle}>{it.title}</Text>
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{it.category}</Text>
                    </View>
                  </View>
                  <Text style={styles.reason}>{it.reason}</Text>
                  <View style={styles.links}>
                    <Pressable style={styles.linkBtn} onPress={() => void Linking.openURL(it.kakaoMapUrl)}>
                      <Ionicons name="map-outline" size={15} color={colors.brand} />
                      <Text style={styles.linkText}>카카오맵</Text>
                    </Pressable>
                    <Pressable style={styles.linkBtn} onPress={() => void Linking.openURL(it.naverMapUrl)}>
                      <Ionicons name="navigate-outline" size={15} color={colors.brand} />
                      <Text style={styles.linkText}>네이버지도</Text>
                    </Pressable>
                  </View>
                </View>
              ))}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xxl,
    paddingTop: spacing.md,
    maxHeight: '78%',
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.faint,
    marginBottom: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  title: { fontSize: 20, fontWeight: '800', color: colors.ink },
  loadingBox: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xxl },
  loadingText: { color: colors.muted },
  list: { gap: spacing.md, paddingBottom: spacing.md },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
    ...shadow.soft,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  cardTitle: { flex: 1, fontSize: 16, fontWeight: '700', color: colors.ink },
  badge: { backgroundColor: colors.surfaceAlt, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText: { fontSize: 11, fontWeight: '700', color: colors.brand },
  reason: { fontSize: 14, color: colors.inkSoft, lineHeight: 20 },
  links: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
  linkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  linkText: { fontSize: 13, fontWeight: '600', color: colors.brand },
});
