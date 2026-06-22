// 화면 4 — 필수 프로필 사진. signed URL 업로드 후 서버 검수.

import { useState } from 'react';
import { Image, StyleSheet } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as ImagePicker from 'expo-image-picker';

import {
  Caption,
  ErrorText,
  PrimaryButton,
  Screen,
  SecondaryButton,
  Title,
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import type { OnboardingStackParamList } from '../../navigation/types';
import { uploadProfileImage } from '../../services/profileImage';

type Props = NativeStackScreenProps<OnboardingStackParamList, 'Photo'>;

export function PhotoScreen({ navigation }: Props): JSX.Element {
  const { setUser } = useAuth();
  const [localUri, setLocalUri] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pick = async (): Promise<void> => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!result.canceled) {
      setLocalUri(result.assets[0].uri);
      setMimeType(result.assets[0].mimeType ?? null);
    }
  };

  const upload = async (): Promise<void> => {
    if (localUri === null) return;
    setBusy(true);
    setError(null);
    try {
      setUser(await uploadProfileImage(localUri, mimeType));
      navigation.navigate('Preferences');
    } catch (e) {
      setError(e instanceof Error ? e.message : '업로드에 실패했습니다.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Title>프로필 사진</Title>
      <Caption>얼굴이 잘 보이는 사진을 선택해서 등록해 주세요. 필수 사항입니다.</Caption>

      {localUri !== null && <Image source={{ uri: localUri }} style={styles.preview} />}

      <SecondaryButton title={localUri === null ? '사진 선택' : '다른 사진 선택'} onPress={pick} />
      <ErrorText message={error} />

      <PrimaryButton title="업로드하고 다음" onPress={upload} loading={busy} disabled={localUri === null} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  preview: { width: 160, height: 160, borderRadius: 80, alignSelf: 'center' },
});
