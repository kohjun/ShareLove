// 화면 4 — 프로필 사진 (선택). signed URL 직접 업로드. 건너뛰기 가능.

import { useState } from 'react';
import { Image, StyleSheet } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as ImagePicker from 'expo-image-picker';

import { api } from '../../api/endpoints';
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

type Props = NativeStackScreenProps<OnboardingStackParamList, 'Photo'>;

const CONTENT_TYPE = 'image/jpeg';

export function PhotoScreen({ navigation }: Props): JSX.Element {
  const { setUser } = useAuth();
  const [localUri, setLocalUri] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pick = async (): Promise<void> => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!result.canceled) setLocalUri(result.assets[0].uri);
  };

  const upload = async (): Promise<void> => {
    if (localUri === null) return;
    setBusy(true);
    setError(null);
    try {
      const urlRes = await api.getImageUploadUrl(CONTENT_TYPE);
      if (!urlRes.ok) throw new Error(urlRes.error.message);

      const fileRes = await fetch(localUri);
      const blob = await fileRes.blob();
      const put = await fetch(urlRes.data.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': CONTENT_TYPE },
        body: blob,
      });
      if (!put.ok) throw new Error(`업로드 실패 (${put.status})`);

      const saveRes = await api.setProfileImage(urlRes.data.publicUrl);
      if (!saveRes.ok) throw new Error(saveRes.error.message);

      setUser(saveRes.data);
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
      <Caption>얼굴이 잘 보이는 사진을 추천해요. 나중에 추가해도 됩니다.</Caption>

      {localUri !== null && <Image source={{ uri: localUri }} style={styles.preview} />}

      <SecondaryButton title={localUri === null ? '사진 선택' : '다른 사진 선택'} onPress={pick} />
      <ErrorText message={error} />

      <PrimaryButton title="업로드하고 다음" onPress={upload} loading={busy} disabled={localUri === null} />
      <SecondaryButton title="건너뛰기" onPress={() => navigation.navigate('Preferences')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  preview: { width: 160, height: 160, borderRadius: 80, alignSelf: 'center' },
});
