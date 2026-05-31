// 프리미엄 스와이프 카드 — Tinder 시그니처 제스처(reanimated). 매칭 전 익명 "미스터리 카드".

import { forwardRef, useCallback, useImperativeHandle } from 'react';
import { Dimensions, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

import { colors, gradients, radius, shadow, spacing } from '../theme/theme';

export type SwipeDirection = 'like' | 'pass';
export interface SwipeCardHandle {
  swipe: (dir: SwipeDirection) => void;
}

interface SwipeCardProps {
  commonTags: string[];
  onSwipe: (dir: SwipeDirection) => void;
}

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');
export const CARD_W = SCREEN_W - spacing.xl * 2;
export const CARD_H = Math.min(SCREEN_H * 0.62, 560);
const THRESHOLD = SCREEN_W * 0.26;
const OUT_X = SCREEN_W * 1.5;

const tagLabel = (t: string): string => (t.includes(':') ? t.split(':')[1] : t);

export const SwipeCard = forwardRef<SwipeCardHandle, SwipeCardProps>(function SwipeCard(
  { commonTags, onSwipe },
  ref,
) {
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);

  const fling = useCallback(
    (dir: SwipeDirection) => {
      tx.value = withTiming(dir === 'like' ? OUT_X : -OUT_X, { duration: 280 }, (finished) => {
        if (finished === true) runOnJS(onSwipe)(dir);
      });
      ty.value = withTiming(60, { duration: 280 });
    },
    [onSwipe, tx, ty],
  );

  useImperativeHandle(ref, () => ({ swipe: fling }), [fling]);

  const pan = Gesture.Pan()
    .onUpdate((e) => {
      tx.value = e.translationX;
      ty.value = e.translationY;
    })
    .onEnd((e) => {
      if (Math.abs(e.translationX) > THRESHOLD) {
        const dir: SwipeDirection = e.translationX > 0 ? 'like' : 'pass';
        tx.value = withTiming(dir === 'like' ? OUT_X : -OUT_X, { duration: 240 }, (finished) => {
          if (finished === true) runOnJS(onSwipe)(dir);
        });
      } else {
        tx.value = withSpring(0);
        ty.value = withSpring(0);
      }
    });

  const cardStyle = useAnimatedStyle(() => {
    const rotate = interpolate(tx.value, [-SCREEN_W, 0, SCREEN_W], [-11, 0, 11], Extrapolation.CLAMP);
    return {
      transform: [{ translateX: tx.value }, { translateY: ty.value }, { rotateZ: `${rotate}deg` }],
    };
  });
  const likeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(tx.value, [0, THRESHOLD], [0, 1], Extrapolation.CLAMP),
  }));
  const passStyle = useAnimatedStyle(() => ({
    opacity: interpolate(tx.value, [-THRESHOLD, 0], [1, 0], Extrapolation.CLAMP),
  }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.card, shadow.card, cardStyle]}>
        <LinearGradient
          colors={gradients.mystery}
          start={{ x: 0.1, y: 0 }}
          end={{ x: 0.9, y: 1 }}
          style={styles.fill}
        >
          <Animated.View style={[styles.stamp, styles.stampLike, likeStyle]}>
            <Text style={styles.stampLikeText}>호감</Text>
          </Animated.View>
          <Animated.View style={[styles.stamp, styles.stampPass, passStyle]}>
            <Text style={styles.stampPassText}>패스</Text>
          </Animated.View>

          <View style={styles.badge}>
            <Ionicons name="sparkles" size={13} color={colors.gold} />
            <Text style={styles.badgeText}>AI 추천</Text>
          </View>

          <View style={styles.center}>
            <View style={styles.orb}>
              <Ionicons name="heart" size={36} color={colors.white} />
            </View>
            <Text style={styles.headline}>취향이 잘 맞는 분이{'\n'}근처에 있어요</Text>
            <Text style={styles.sub}>매칭되면 프로필이 공개돼요</Text>
          </View>

          <View style={styles.tagsBlock}>
            <Text style={styles.tagsLabel}>공통 관심사</Text>
            <View style={styles.tags}>
              {commonTags.slice(0, 6).map((t) => (
                <View key={t} style={styles.tag}>
                  <Text style={styles.tagText}>{tagLabel(t)}</Text>
                </View>
              ))}
            </View>
          </View>
        </LinearGradient>
      </Animated.View>
    </GestureDetector>
  );
});

const styles = StyleSheet.create({
  card: {
    position: 'absolute',
    width: CARD_W,
    height: CARD_H,
    borderRadius: radius.xl,
    overflow: 'hidden',
  },
  fill: { flex: 1, padding: spacing.xl, justifyContent: 'space-between' },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  badgeText: { color: colors.white, fontSize: 12, fontWeight: '700', letterSpacing: 0.3 },
  center: { alignItems: 'center', gap: spacing.md },
  orb: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  headline: {
    color: colors.white,
    fontSize: 26,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: -0.4,
    lineHeight: 32,
  },
  sub: { color: 'rgba(255,255,255,0.7)', fontSize: 14 },
  tagsBlock: { gap: spacing.sm },
  tagsLabel: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tag: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: radius.pill,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  tagText: { color: colors.white, fontSize: 13, fontWeight: '600' },
  stamp: {
    position: 'absolute',
    top: 28,
    zIndex: 5,
    borderWidth: 3,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  stampLike: { left: 24, borderColor: '#5EE6A8', transform: [{ rotate: '-16deg' }] },
  stampLikeText: { color: '#5EE6A8', fontSize: 28, fontWeight: '900', letterSpacing: 1 },
  stampPass: { right: 24, borderColor: '#FF7A8A', transform: [{ rotate: '16deg' }] },
  stampPassText: { color: '#FF7A8A', fontSize: 28, fontWeight: '900', letterSpacing: 1 },
});
