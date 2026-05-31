// 화면 5 — 매칭 상대 조건. 저장 시 서버가 onboarded=true 계산 → 메인 자동 전환.

import { useState } from 'react';
import type { Gender } from '@sharelove/shared';

import { api } from '../../api/endpoints';
import { Caption, Chip, ChipRow, ErrorText, Field, PrimaryButton, Screen, Title } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';

const GENDERS: { value: Gender; label: string }[] = [
  { value: 'female', label: '여성' },
  { value: 'male', label: '남성' },
  { value: 'other', label: '기타' },
];

export function PreferencesScreen(): JSX.Element {
  const { setUser } = useAuth();
  const [targetGender, setTargetGender] = useState<Gender | null>(null);
  const [ageMin, setAgeMin] = useState('25');
  const [ageMax, setAgeMax] = useState('35');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onFinish = async (): Promise<void> => {
    if (targetGender === null) return;
    const min = Number(ageMin);
    const max = Number(ageMax);
    if (!Number.isInteger(min) || !Number.isInteger(max) || min < 18 || max < min) {
      setError('나이 범위를 확인하세요 (18 이상, 최소 ≤ 최대).');
      return;
    }
    setBusy(true);
    setError(null);
    const res = await api.setPreferences({ targetGender, ageMin: min, ageMax: max });
    setBusy(false);
    if (!res.ok) {
      setError(res.error.message);
      return;
    }
    // onboarded=true → RootNavigator 가 메인 스택으로 자동 전환
    setUser(res.data);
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
      <PrimaryButton title="완료" onPress={onFinish} loading={busy} disabled={targetGender === null} />
    </Screen>
  );
}
