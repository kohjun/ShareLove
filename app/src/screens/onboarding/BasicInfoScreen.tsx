// 화면 2 — 기본 정보 (이름/생년월일/성별/지역).

import { useState } from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { Gender } from '@sharelove/shared';

import { api } from '../../api/endpoints';
import { Caption, Chip, ChipRow, ErrorText, Field, PrimaryButton, Screen, Title } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import type { OnboardingStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<OnboardingStackParamList, 'BasicInfo'>;

const GENDERS: { value: Gender; label: string }[] = [
  { value: 'male', label: '남성' },
  { value: 'female', label: '여성' },
  { value: 'other', label: '기타' },
];

export function BasicInfoScreen({ navigation }: Props): JSX.Element {
  const { setUser } = useAuth();
  const [name, setName] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [gender, setGender] = useState<Gender | null>(null);
  const [region, setRegion] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit =
    name.trim() !== '' &&
    /^\d{4}-\d{2}-\d{2}$/.test(birthDate) &&
    gender !== null &&
    region.trim() !== '';

  const onNext = async (): Promise<void> => {
    if (gender === null) return;
    setBusy(true);
    setError(null);
    const res = await api.updateBasicInfo({
      name: name.trim(),
      birthDate,
      gender,
      region: region.trim(),
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.error.message);
      return;
    }
    setUser(res.data);
    navigation.navigate('Tags');
  };

  return (
    <Screen>
      <Title>기본 정보</Title>
      <Field label="이름/닉네임" value={name} onChangeText={setName} placeholder="표시될 이름" />
      <Field
        label="생년월일"
        value={birthDate}
        onChangeText={setBirthDate}
        placeholder="YYYY-MM-DD"
        keyboardType="numbers-and-punctuation"
        maxLength={10}
      />
      <Caption>성별</Caption>
      <ChipRow>
        {GENDERS.map((g) => (
          <Chip key={g.value} label={g.label} selected={gender === g.value} onPress={() => setGender(g.value)} />
        ))}
      </ChipRow>
      <Field label="거주 지역" value={region} onChangeText={setRegion} placeholder="예: 서울 강남구" />
      <ErrorText message={error} />
      <PrimaryButton title="다음" onPress={onNext} loading={busy} disabled={!canSubmit} />
    </Screen>
  );
}
