import { useEffect, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import type { Gender, UserPublic } from '@sharelove/shared';

import { api } from '../api/endpoints';
import { uploadProfileImage } from '../services/profileImage';
import { colors, radius, spacing } from '../theme/theme';

const GENDERS: Array<{ value: Gender; label: string }> = [
  { value: 'male', label: '남성' },
  { value: 'female', label: '여성' },
  { value: 'other', label: '기타' },
];

export function EditProfileModal({
  visible,
  user,
  onClose,
  onSaved,
}: {
  visible: boolean;
  user: UserPublic;
  onClose: () => void;
  onSaved: (user: UserPublic) => void;
}): JSX.Element {
  const [name, setName] = useState(user.name);
  const [region, setRegion] = useState(user.region ?? '');
  const [gender, setGender] = useState<Gender>(user.gender ?? 'other');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setName(user.name);
    setRegion(user.region ?? '');
    setGender(user.gender ?? 'other');
    setImageUri(null);
    setImageMimeType(null);
    setError(null);
  }, [user, visible]);

  const pickImage = async (): Promise<void> => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!result.canceled) {
      setImageUri(result.assets[0].uri);
      setImageMimeType(result.assets[0].mimeType ?? null);
    }
  };

  const save = async (): Promise<void> => {
    if (user.birthDate === null || name.trim() === '' || region.trim() === '') return;
    setBusy(true);
    setError(null);
    try {
      const basic = await api.updateBasicInfo({
        name: name.trim(),
        birthDate: user.birthDate,
        gender,
        region: region.trim(),
      });
      if (!basic.ok) throw new Error(basic.error.message);
      let updated = basic.data;
      if (imageUri !== null) {
        updated = await uploadProfileImage(imageUri, imageMimeType);
      }
      onSaved(updated);
      onClose();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : '프로필을 저장하지 못했습니다.');
    } finally {
      setBusy(false);
    }
  };

  const previewUri = imageUri ?? user.profileImageUrl;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>프로필 수정</Text>
          <Pressable onPress={onClose} hitSlop={12}>
            <Ionicons name="close" size={26} color={colors.ink} />
          </Pressable>
        </View>

        <Pressable style={styles.imageButton} onPress={() => void pickImage()}>
          {previewUri !== null ? (
            <Image source={{ uri: previewUri }} style={styles.image} />
          ) : (
            <View style={styles.imageFallback}>
              <Ionicons name="camera" size={32} color={colors.brand} />
            </View>
          )}
          <Text style={styles.imageLabel}>사진 변경</Text>
        </Pressable>

        <Text style={styles.label}>닉네임</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          maxLength={40}
          style={styles.input}
        />

        <Text style={styles.label}>지역</Text>
        <TextInput
          value={region}
          onChangeText={setRegion}
          maxLength={60}
          style={styles.input}
        />

        <Text style={styles.label}>성별</Text>
        <View style={styles.genderRow}>
          {GENDERS.map((item) => (
            <Pressable
              key={item.value}
              onPress={() => setGender(item.value)}
              style={[styles.genderChip, gender === item.value && styles.genderChipSelected]}
            >
              <Text
                style={[
                  styles.genderText,
                  gender === item.value && styles.genderTextSelected,
                ]}
              >
                {item.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.birthNote}>
          생년월일 변경은 연령 확인을 위해 고객지원으로 문의해 주세요.
        </Text>
        {error !== null && <Text style={styles.error}>{error}</Text>}
        <Pressable
          style={[styles.save, busy && styles.saveDisabled]}
          disabled={busy || name.trim() === '' || region.trim() === ''}
          onPress={() => void save()}
        >
          <Text style={styles.saveText}>{busy ? '저장 중...' : '저장'}</Text>
        </Pressable>
      </ScrollView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, backgroundColor: colors.bg, padding: spacing.xl, gap: spacing.md },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xl,
  },
  title: { color: colors.ink, fontSize: 22, fontWeight: '800' },
  imageButton: { alignItems: 'center', gap: spacing.sm, marginVertical: spacing.lg },
  image: { width: 120, height: 120, borderRadius: 60 },
  imageFallback: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageLabel: { color: colors.brand, fontWeight: '700' },
  label: { color: colors.inkSoft, fontSize: 13, fontWeight: '700' },
  input: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    color: colors.ink,
    fontSize: 15,
  },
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
  birthNote: { color: colors.muted, fontSize: 12, lineHeight: 18 },
  error: { color: colors.brand, fontSize: 13 },
  save: {
    alignItems: 'center',
    backgroundColor: colors.brand,
    borderRadius: radius.pill,
    paddingVertical: 14,
    marginTop: spacing.md,
  },
  saveDisabled: { opacity: 0.5 },
  saveText: { color: colors.white, fontWeight: '800' },
});
