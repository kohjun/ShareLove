// 화면 3 — 취향 태그 멀티 선택 (shared TAG_OPTIONS 사용).

import { useState } from 'react';
import { View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { TAG_CATEGORIES, TAG_OPTIONS, type TagCategory, type TagSelection } from '@sharelove/shared';

import { api } from '../../api/endpoints';
import { Caption, Chip, ChipRow, ErrorText, PrimaryButton, Screen, Title } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import type { OnboardingStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<OnboardingStackParamList, 'Tags'>;

const CATEGORY_LABEL: Record<TagCategory, string> = {
  food: '음식',
  hobby: '취미',
  lifestyle: '라이프스타일',
  mbti: 'MBTI',
};

const tagKey = (category: TagCategory, value: string): string => `${category}:${value}`;

export function TagsScreen({ navigation }: Props): JSX.Element {
  const { setUser } = useAuth();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggle = (category: TagCategory, value: string): void => {
    setSelected((prev) => {
      const next = new Set(prev);
      const key = tagKey(category, value);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const onNext = async (): Promise<void> => {
    const tags: TagSelection[] = [];
    for (const category of TAG_CATEGORIES) {
      for (const value of TAG_OPTIONS[category]) {
        if (selected.has(tagKey(category, value))) tags.push({ category, value });
      }
    }
    setBusy(true);
    setError(null);
    const res = await api.setTags({ tags });
    setBusy(false);
    if (!res.ok) {
      setError(res.error.message);
      return;
    }
    setUser(res.data);
    navigation.navigate('Photo');
  };

  return (
    <Screen>
      <Title>취향 태그</Title>
      <Caption>관심사를 선택하세요. 공통점이 많을수록 매칭 확률이 올라가요. (최소 1개)</Caption>

      {TAG_CATEGORIES.map((category) => (
        <View key={category} style={{ gap: 8 }}>
          <Caption>{CATEGORY_LABEL[category]}</Caption>
          <ChipRow>
            {TAG_OPTIONS[category].map((value) => (
              <Chip
                key={value}
                label={value}
                selected={selected.has(tagKey(category, value))}
                onPress={() => toggle(category, value)}
              />
            ))}
          </ChipRow>
        </View>
      ))}

      <ErrorText message={error} />
      <PrimaryButton title="다음" onPress={onNext} loading={busy} disabled={selected.size === 0} />
    </Screen>
  );
}
