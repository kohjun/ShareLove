import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  TAG_CATEGORIES,
  TAG_OPTIONS,
  type Gender,
  type TagCategory,
  type TagSelection,
} from '@sharelove/shared';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api } from '../api/endpoints';
import { Chip, ChipRow } from './ui';
import { colors, radius, spacing } from '../theme/theme';

const CATEGORY_LABEL: Record<TagCategory, string> = {
  food: '음식',
  hobby: '취미',
  lifestyle: '라이프스타일',
  mbti: 'MBTI',
};

const GENDERS: Array<{ value: Gender; label: string }> = [
  { value: 'female', label: '여성' },
  { value: 'male', label: '남성' },
  { value: 'other', label: '기타' },
];

const tagKey = (category: TagCategory, value: string): string => `${category}:${value}`;

export function MatchSettingsModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}): JSX.Element {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [targetGender, setTargetGender] = useState<Gender>('female');
  const [ageMin, setAgeMin] = useState('25');
  const [ageMax, setAgeMax] = useState('35');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    setLoading(true);
    setError(null);
    void api.getMatchSettings().then((result) => {
      if (!active) return;
      setLoading(false);
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      setSelected(
        new Set(result.data.tags.map((tag) => tagKey(tag.category, tag.value))),
      );
      if (result.data.preferences !== null) {
        setTargetGender(result.data.preferences.targetGender);
        setAgeMin(String(result.data.preferences.ageMin));
        setAgeMax(String(result.data.preferences.ageMax));
      }
    });
    return () => {
      active = false;
    };
  }, [visible]);

  const toggleTag = (category: TagCategory, value: string): void => {
    setSelected((current) => {
      const next = new Set(current);
      const key = tagKey(category, value);
      if (next.has(key)) {
        next.delete(key);
      } else {
        if (next.size >= 30) {
          setError('관심사는 최대 30개까지 선택할 수 있습니다.');
          return current;
        }
        next.add(key);
      }
      setError(null);
      return next;
    });
  };

  const save = async (): Promise<void> => {
    const min = Number(ageMin);
    const max = Number(ageMax);
    if (
      selected.size === 0 ||
      !Number.isInteger(min) ||
      !Number.isInteger(max) ||
      min < 18 ||
      max > 100 ||
      min > max
    ) {
      setError('관심사를 1개 이상 선택하고 18~100세 범위를 확인해 주세요.');
      return;
    }

    const tags: TagSelection[] = [];
    for (const category of TAG_CATEGORIES) {
      for (const value of TAG_OPTIONS[category]) {
        if (selected.has(tagKey(category, value))) {
          tags.push({ category, value });
        }
      }
    }

    setBusy(true);
    setError(null);
    const result = await api.updateMatchSettings({
      tags,
      preferences: { targetGender, ageMin: min, ageMax: max },
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <Text style={styles.title}>관심사 및 매칭 조건</Text>
          <Pressable onPress={onClose} hitSlop={12} disabled={busy}>
            <Ionicons name="close" size={26} color={colors.ink} />
          </Pressable>
        </View>

        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator size="large" color={colors.brand} />
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.content}>
            <Text style={styles.caption}>
              관심사가 비슷하고 원하는 조건에 맞는 상대를 찾는 데 사용됩니다.
            </Text>

            {TAG_CATEGORIES.map((category) => (
              <View key={category} style={styles.section}>
                <Text style={styles.sectionTitle}>{CATEGORY_LABEL[category]}</Text>
                <ChipRow>
                  {TAG_OPTIONS[category].map((value) => (
                    <Chip
                      key={value}
                      label={value}
                      selected={selected.has(tagKey(category, value))}
                      onPress={() => toggleTag(category, value)}
                    />
                  ))}
                </ChipRow>
              </View>
            ))}

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>선호 성별</Text>
              <View style={styles.genderRow}>
                {GENDERS.map((gender) => (
                  <Pressable
                    key={gender.value}
                    style={[
                      styles.genderChip,
                      targetGender === gender.value && styles.genderChipSelected,
                    ]}
                    onPress={() => setTargetGender(gender.value)}
                  >
                    <Text
                      style={[
                        styles.genderText,
                        targetGender === gender.value && styles.genderTextSelected,
                      ]}
                    >
                      {gender.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={styles.ageRow}>
              <View style={styles.ageField}>
                <Text style={styles.sectionTitle}>최소 나이</Text>
                <TextInput
                  value={ageMin}
                  onChangeText={setAgeMin}
                  keyboardType="number-pad"
                  maxLength={3}
                  style={styles.input}
                />
              </View>
              <View style={styles.ageField}>
                <Text style={styles.sectionTitle}>최대 나이</Text>
                <TextInput
                  value={ageMax}
                  onChangeText={setAgeMax}
                  keyboardType="number-pad"
                  maxLength={3}
                  style={styles.input}
                />
              </View>
            </View>

            {error !== null && <Text style={styles.error}>{error}</Text>}
            <Pressable
              style={[styles.save, busy && styles.saveDisabled]}
              disabled={busy}
              onPress={() => void save()}
            >
              <Text style={styles.saveText}>{busy ? '저장 중...' : '저장'}</Text>
            </Pressable>
          </ScrollView>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  title: { color: colors.ink, fontSize: 21, fontWeight: '800' },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: spacing.xl, gap: spacing.xl, paddingBottom: 48 },
  caption: { color: colors.inkSoft, fontSize: 13, lineHeight: 20 },
  section: { gap: spacing.sm },
  sectionTitle: { color: colors.ink, fontSize: 14, fontWeight: '700' },
  genderRow: { flexDirection: 'row', gap: spacing.sm },
  genderChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
  },
  genderChipSelected: { backgroundColor: colors.brand },
  genderText: { color: colors.inkSoft, fontWeight: '700' },
  genderTextSelected: { color: colors.white },
  ageRow: { flexDirection: 'row', gap: spacing.md },
  ageField: { flex: 1, gap: spacing.sm },
  input: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    color: colors.ink,
    fontSize: 15,
  },
  error: { color: colors.brand, fontSize: 13, lineHeight: 19 },
  save: {
    alignItems: 'center',
    backgroundColor: colors.brand,
    borderRadius: radius.pill,
    paddingVertical: 14,
  },
  saveDisabled: { opacity: 0.5 },
  saveText: { color: colors.white, fontWeight: '800' },
});
