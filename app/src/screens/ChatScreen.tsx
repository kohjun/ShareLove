// 서버 영속 채팅. 프리미엄: AI 대화 주제 + 데이트 장소 추천.

import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Linking,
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
  sendMessage,
  subscribeMessages,
  type IncomingMessage,
} from '../services/chat';
import type { MatchesStackParamList } from '../navigation/types';
import { colors, gradients, radius, spacing } from '../theme/theme';
import { config } from '../config/env';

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
  const { user, setUser } = useAuth();
  const myId = user?.id ?? '';
  const isPremium = user?.subscriptionTier === 'premium' || user?.subscriptionTier === 'vip';

  const flatListRef = useRef<FlatList>(null);
  const sendingRef = useRef(false);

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
    const unsub = subscribeMessages(matchId, (m) => {
      setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
    });
    return unsub;
  }, [matchId, myId]);

  // 실시간 AI 대화 조력자 (새 대화 메시지가 수신되면 Claude 기반 추천 답변 생성)
  useEffect(() => {
    if (
      !isPremium ||
      messages.length === 0 ||
      user?.aiConsentVersion !== config.aiConsentVersion
    ) {
      return undefined;
    }

    const fetchAssistantRecs = async (): Promise<void> => {
      const res = await api.getChatAssistantRecommendations(matchId);
      if (res.ok) {
        setTopics(res.data.recommendations);
      }
    };

    const timer = setTimeout(() => {
      void fetchAssistantRecs();
    }, 800); // 연속 수신 시 API 호출 과부하 방지를 위한 디바운스

    return () => clearTimeout(timer);
  }, [messages, isPremium, matchId, user?.aiConsentVersion]);

  const ensureAiConsent = async (): Promise<boolean> => {
    if (user?.aiConsentVersion === config.aiConsentVersion) return true;

    return new Promise((resolve) => {
      Alert.alert(
        '외부 AI 데이터 사용 동의',
        'ShareLove는 대화 주제, 데이트 장소, 답변 추천을 위해 공통 관심사, 지역·날씨, 최근 채팅 최대 20개를 Anthropic Claude에 전송할 수 있습니다. 전화번호와 프로필 사진은 전송하지 않습니다. 동의는 선택이며 프로필에서 언제든 철회할 수 있습니다.',
        [
          { text: '취소', style: 'cancel', onPress: () => resolve(false) },
          {
            text: '처리방침 보기',
            onPress: () => {
              if (config.legal.privacyUrl.length > 0) {
                void Linking.openURL(config.legal.privacyUrl);
              }
              resolve(false);
            },
          },
          {
            text: '동의하고 사용',
            onPress: () => {
              void (async () => {
                const res = await api.setAiConsent(true, config.aiConsentVersion);
                if (!res.ok) {
                  Alert.alert('동의 저장 실패', res.error.message);
                  resolve(false);
                  return;
                }
                setUser(res.data);
                resolve(true);
              })();
            },
          },
        ],
        { cancelable: true, onDismiss: () => resolve(false) },
      );
    });
  };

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

  const onLeave = (): void => {
    Alert.alert(
      '채팅방 나가기',
      '채팅방을 나가면 매칭이 종료되어 더 이상 대화할 수 없고 목록에서 사라집니다. 안전 및 분쟁 대응을 위한 기록은 개인정보처리방침에 따라 보관될 수 있습니다.',
      [
        { text: '취소', style: 'cancel' },
        {
          text: '네, 나가기',
          style: 'destructive',
          onPress: () => {
            void api.leaveMatch(matchId).then((res) => {
              if (res.ok) {
                navigation.goBack();
              } else {
                Alert.alert('오류', '채팅방 나가기에 실패했어요.');
              }
            });
          },
        },
      ],
    );
  };

  const onBlock = (): void => {
    if (reportedUserId.length === 0) return;
    Alert.alert('사용자 차단', '차단하면 이 매칭이 종료되고 서로 다시 추천되지 않습니다.', [
      { text: '취소', style: 'cancel' },
      {
        text: '차단',
        style: 'destructive',
        onPress: () => {
          void api.blockUser(reportedUserId).then((res) => {
            if (res.ok) {
              navigation.goBack();
            } else {
              Alert.alert('차단 실패', res.error.message);
            }
          });
        },
      },
    ]);
  };

  useEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
          <Pressable onPress={onLeave} hitSlop={10}>
            <Ionicons name="exit-outline" size={22} color={colors.muted} />
          </Pressable>
          {reportedUserId.length > 0 && (
            <>
              <Pressable onPress={onBlock} hitSlop={10}>
                <Ionicons name="ban-outline" size={20} color={colors.muted} />
              </Pressable>
              <Pressable onPress={onReport} hitSlop={10}>
                <Ionicons name="flag-outline" size={20} color={colors.muted} />
              </Pressable>
            </>
          )}
        </View>
      ),
    });
  }, [navigation, reportedUserId, matchId]);

  const onSend = async (overrideText?: string): Promise<void> => {
    const trimmed = (overrideText ?? text).trim();
    if (trimmed.length === 0 || sendingRef.current) return;
    sendingRef.current = true;
    setText('');
    try {
      await sendMessage(matchId, trimmed);
    } catch (error) {
      setText(trimmed);
      Alert.alert(
        '메시지 전송 실패',
        error instanceof Error ? error.message : '잠시 후 다시 시도해 주세요.',
      );
    } finally {
      sendingRef.current = false;
    }
  };

  const onTopics = async (): Promise<void> => {
    if (!(await ensureAiConsent())) return;
    setLoadingTopics(true);
    const res = await api.getTopics(matchId);
    setLoadingTopics(false);
    if (res.ok) setTopics(res.data.topics);
  };

  const onDateRecs = async (): Promise<void> => {
    if (!(await ensureAiConsent())) return;
    setDateModal({ visible: true, items: [], loading: true });
    const res = await api.getDateRecommendations(matchId);
    setDateModal({ visible: true, items: res.ok ? res.data.items : [], loading: false });
  };

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={92}
      >
        <FlatList
          ref={flatListRef}
          style={styles.flex}
          contentContainerStyle={styles.listContent}
          data={messages}
          keyExtractor={(m) => m.id}
          renderItem={({ item }) => <Bubble mine={item.senderId === myId} text={item.text} />}
          ListEmptyComponent={
            <Text style={styles.empty}>
              {name} 님과 매칭됐어요!{'\n'}먼저 인사를 건네보세요 👋
            </Text>
          }
          onContentSizeChange={() => {
            flatListRef.current?.scrollToEnd({ animated: true });
          }}
          onLayout={() => {
            flatListRef.current?.scrollToEnd({ animated: false });
          }}
        />

        {isPremium && (
          <View style={styles.premiumBar}>
            <View style={styles.premiumBtnRow}>
              <Pressable style={styles.premiumBtn} onPress={() => void onTopics()} disabled={loadingTopics}>
                <Ionicons name="flash" size={14} color={colors.brand} />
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
            onSubmitEditing={({ nativeEvent }) => void onSend(nativeEvent.text)}
            placeholder="메시지 보내기"
            placeholderTextColor={colors.muted}
            returnKeyType="send"
            submitBehavior="submit"
            multiline
          />
          <Pressable
            accessibilityLabel="send-message"
            accessibilityRole="button"
            hitSlop={8}
            style={styles.sendPressable}
            testID="send-message-button"
            onPress={() => void onSend()}
            disabled={text.trim().length === 0}
          >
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
  sendPressable: { width: 44, height: 44, borderRadius: 22 },
  sendBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
