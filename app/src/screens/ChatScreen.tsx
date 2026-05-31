// 채팅 — 프리미엄 메시지 UI (RTDB 실시간). 프리미엄: AI 대화 주제 + 데이트 장소 추천.

import { useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { DateRecommendationCard } from '@sharelove/shared';

import { api } from '../api/endpoints';
import { DateRecsModal } from '../components/DateRecsModal';
import { useAuth } from '../context/AuthContext';
import {
  ensureRoom,
  isFirebaseConfigured,
  sendMessage,
  subscribeMessages,
  type IncomingMessage,
} from '../services/chat';
import type { MatchesStackParamList } from '../navigation/types';
import { colors, gradients, radius, spacing } from '../theme/theme';

type Props = NativeStackScreenProps<MatchesStackParamList, 'Chat'>;

interface DateModalState {
  visible: boolean;
  items: DateRecommendationCard[];
  loading: boolean;
}

function Bubble({ mine, text }: { mine: boolean; text: string }): JSX.Element {
  if (mine) {
    return (
      <View style={[styles.row, styles.rowEnd]}>
        <LinearGradient
          colors={gradients.brand}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.bubble, styles.mine]}
        >
          <Text style={styles.mineText}>{text}</Text>
        </LinearGradient>
      </View>
    );
  }
  return (
    <View style={[styles.row, styles.rowStart]}>
      <View style={[styles.bubble, styles.theirs]}>
        <Text style={styles.theirsText}>{text}</Text>
      </View>
    </View>
  );
}

export function ChatScreen({ route, navigation }: Props): JSX.Element {
  const { matchId, name, reportedUserId } = route.params;
  const { user } = useAuth();
  const myId = user?.id ?? '';
  const isPremium = user?.subscriptionTier === 'premium';

  const [messages, setMessages] = useState<IncomingMessage[]>([]);
  const [text, setText] = useState('');
  const [topics, setTopics] = useState<string[]>([]);
  const [loadingTopics, setLoadingTopics] = useState(false);
  const [dateModal, setDateModal] = useState<DateModalState>({
    visible: false,
    items: [],
    loading: false,
  });

  useEffect(() => {
    if (!isFirebaseConfigured) return undefined;
    void ensureRoom(matchId, { userA: myId, userB: '', createdAt: Date.now(), status: 'active' });
    const unsub = subscribeMessages(matchId, (m) => {
      setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
    });
    return unsub;
  }, [matchId, myId]);

  const onReport = (): void => {
    if (reportedUserId.length === 0) return;
    const submit = (reason: string): void => {
      void api.reportUser(reportedUserId, reason).then((res) => {
        Alert.alert(
          res.ok ? '신고 접수됨' : '오류',
          res.ok ? '신고가 접수되었어요. 검토 후 조치됩니다.' : '신고에 실패했어요.',
        );
      });
    };
    Alert.alert('신고하기', '사유를 선택하세요', [
      { text: '부적절한 언행', onPress: () => submit('부적절한 언행') },
      { text: '가짜 프로필', onPress: () => submit('가짜 프로필') },
      { text: '기타', onPress: () => submit('기타') },
      { text: '취소', style: 'cancel' },
    ]);
  };

  useEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Pressable onPress={onReport} hitSlop={10}>
          <Ionicons name="flag-outline" size={20} color={colors.muted} />
        </Pressable>
      ),
    });
  }, [navigation, reportedUserId]);

  const onSend = async (): Promise<void> => {
    const trimmed = text.trim();
    if (trimmed.length === 0) return;
    setText('');
    await sendMessage(matchId, myId, trimmed);
  };

  const onTopics = async (): Promise<void> => {
    setLoadingTopics(true);
    const res = await api.getTopics(matchId);
    setLoadingTopics(false);
    if (res.ok) setTopics(res.data.topics);
  };

  const onDateRecs = async (): Promise<void> => {
    setDateModal({ visible: true, items: [], loading: true });
    const res = await api.getDateRecommendations(matchId);
    setDateModal({ visible: true, items: res.ok ? res.data.items : [], loading: false });
  };

  if (!isFirebaseConfigured) {
    return (
      <SafeAreaView style={styles.safe} edges={['bottom']}>
        <View style={styles.notice}>
          <Ionicons name="chatbubbles-outline" size={40} color={colors.faint} />
          <Text style={styles.noticeTitle}>채팅 준비 중</Text>
          <Text style={styles.noticeSub}>
            실시간 채팅을 사용하려면 Firebase(RTDB) 설정이 필요해요.{'\n'}
            .env 의 EXPO_PUBLIC_FIREBASE_* 를 채우면 활성화됩니다.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={92}
      >
        <FlatList
          style={styles.flex}
          contentContainerStyle={styles.listContent}
          data={[...messages].reverse()}
          inverted
          keyExtractor={(m) => m.id}
          renderItem={({ item }) => <Bubble mine={item.senderId === myId} text={item.text} />}
          ListEmptyComponent={
            <Text style={styles.empty}>{name} 님과 매칭됐어요!{'\n'}먼저 인사를 건네보세요 👋</Text>
          }
        />

        {isPremium && (
          <View style={styles.premiumBar}>
            <View style={styles.premiumBtnRow}>
              <Pressable style={styles.premiumBtn} onPress={() => void onTopics()} disabled={loadingTopics}>
                <Ionicons name="sparkles" size={14} color={colors.brand} />
                <Text style={styles.premiumBtnText}>
                  {loadingTopics ? '주제 찾는 중…' : 'AI 대화 주제'}
                </Text>
              </Pressable>
              <Pressable style={styles.premiumBtn} onPress={() => void onDateRecs()}>
                <Ionicons name="heart-circle-outline" size={15} color={colors.brand} />
                <Text style={styles.premiumBtnText}>데이트 장소</Text>
              </Pressable>
            </View>
            {topics.length > 0 && (
              <FlatList
                horizontal
                data={topics}
                keyExtractor={(_, i) => `${i}`}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.topicChips}
                style={styles.topicChipsList}
                renderItem={({ item }) => (
                  <Pressable style={styles.topicChip} onPress={() => setText(item)}>
                    <Text style={styles.topicChipText} numberOfLines={2}>
                      {item}
                    </Text>
                  </Pressable>
                )}
              />
            )}
          </View>
        )}

        <View style={styles.inputBar}>
          <TextInput
            style={styles.input}
            value={text}
            onChangeText={setText}
            placeholder="메시지 보내기"
            placeholderTextColor={colors.muted}
            multiline
          />
          <Pressable onPress={() => void onSend()} disabled={text.trim().length === 0}>
            <LinearGradient
              colors={text.trim().length === 0 ? ['#F3C6D3', '#F0B6C8'] : gradients.brand}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.sendBtn}
            >
              <Ionicons name="arrow-up" size={22} color={colors.white} />
            </LinearGradient>
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      <DateRecsModal
        visible={dateModal.visible}
        items={dateModal.items}
        loading={dateModal.loading}
        onClose={() => setDateModal((prev) => ({ ...prev, visible: false }))}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  listContent: { padding: spacing.lg, gap: spacing.sm, flexGrow: 1, justifyContent: 'flex-end' },
  row: { flexDirection: 'row', marginVertical: 2 },
  rowEnd: { justifyContent: 'flex-end' },
  rowStart: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '78%', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20 },
  mine: { borderBottomRightRadius: 6 },
  mineText: { color: colors.white, fontSize: 15, lineHeight: 20 },
  theirs: { backgroundColor: colors.surfaceAlt, borderBottomLeftRadius: 6 },
  theirsText: { color: colors.ink, fontSize: 15, lineHeight: 20 },
  empty: {
    textAlign: 'center',
    color: colors.muted,
    lineHeight: 22,
    transform: [{ scaleY: -1 }],
    marginTop: spacing.xxl,
  },
  premiumBar: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm, gap: spacing.sm },
  premiumBtnRow: { flexDirection: 'row', gap: spacing.sm },
  premiumBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
  },
  premiumBtnText: { color: colors.brand, fontWeight: '700', fontSize: 13 },
  topicChipsList: { flexGrow: 0 },
  topicChips: { gap: spacing.sm },
  topicChip: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
    maxWidth: 240,
  },
  topicChipText: { color: colors.ink, fontSize: 13 },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  input: {
    flex: 1,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingTop: 12,
    paddingBottom: 12,
    fontSize: 15,
    color: colors.ink,
    maxHeight: 120,
  },
  sendBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  notice: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xl },
  noticeTitle: { fontSize: 20, fontWeight: '800', color: colors.ink },
  noticeSub: { fontSize: 14, color: colors.muted, textAlign: 'center', lineHeight: 20 },
});
