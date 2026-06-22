// 화면 5 — 매칭 상대 조건. 저장 시 서버가 onboarded=true 계산 → 메인 자동 전환.

import { useState } from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { Gender } from '@sharelove/shared';

import { Caption, Chip, ChipRow, ErrorText, Field, PrimaryButton, Screen, Title } from '../../components/ui';
import type { OnboardingStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<OnboardingStackParamList, 'Preferences'>;

const GENDERS: { value: Gender; label: string }[] = [
  { value: 'female', label: '여성' },
  { value: 'male', label: '남성' },
  { value: 'other', label: '기타' },
];

export function PreferencesScreen({ navigation }: Props): JSX.Element {
  const [targetGender, setTargetGender] = useState<Gender | null>(null);
  const [ageMin, setAgeMin] = useState('25');
  const [ageMax, setAgeMax] = useState('35');
  const [error, setError] = useState<string | null>(null);

  const onFinish = (): void => {
    if (targetGender === null) return;
    const min = Number(ageMin);
    const max = Number(ageMax);
    if (!Number.isInteger(min) || !Number.isInteger(max) || min < 18 || max < min) {
      setError('나이 범위를 확인하세요 (18 이상, 최소 ≤ 최대).');
      return;
    }
    setError(null);
    navigation.navigate('Subscription', {
      preferencesData: { targetGender, ageMin: min, ageMax: max },
    });
  };

  return (
    <Screen>
      <Title>매칭 상대 조건</Title>
      <Caption>어떤 분을 만나고 싶나요?</Caption>

      <Caption>성별</Caption>
      <ChipRow>
        {GENDERS.map((g) => (
          <Chip
            key={g.value}
            label={g.label}
            selected={targetGender === g.value}
            onPress={() => setTargetGender(g.value)}
          />
        ))}
      </ChipRow>

      <Field label="최소 나이" value={ageMin} onChangeText={setAgeMin} keyboardType="number-pad" maxLength={3} />
      <Field label="최대 나이" value={ageMax} onChangeText={setAgeMax} keyboardType="number-pad" maxLength={3} />

      <ErrorText message={error} />
      <PrimaryButton title="다음" onPress={onFinish} disabled={targetGender === null} />
    </Screen>
  );
}
