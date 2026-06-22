// 화면 1 — 전화번호 인증 (Firebase 전화 인증 추상화 위에서 동작; dev 는 stub).

import { useMemo, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Caption, ErrorText, Field, PrimaryButton, Screen, Title } from '../components/ui';
import { config } from '../config/env';
import { useAuth } from '../context/AuthContext';
import { createPhoneAuth, isStubAuth } from '../services/phoneAuth';
import { colors, spacing } from '../theme/theme';

export function PhoneAuthScreen(): JSX.Element {
  const { signInWithIdToken } = useAuth();
  const flow = useMemo(() => createPhoneAuth(), []);

  const [phone, setPhone] = useState('+8210');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [accepted, setAccepted] = useState(false);

  const onSend = async (): Promise<void> => {
    setBusy(true);
    setError(null);
    try {
      await flow.sendCode(phone.trim());
      setSent(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : '발송에 실패했습니다.');
    } finally {
      setBusy(false);
    }
  };

  const onConfirm = async (): Promise<void> => {
    if (!accepted) {
      setError('이용약관과 개인정보처리방침에 동의해 주세요.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const idToken = await flow.confirmCode(code.trim());
      const res = await signInWithIdToken(idToken);
      if (!res.ok) setError(res.message ?? '로그인에 실패했습니다.');
    } catch (e) {
      setError(e instanceof Error ? e.message : '인증에 실패했습니다.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Title>전화번호로 시작하기</Title>
      <Caption>
        근처의 잘 맞는 상대를 AI가 먼저 찾아드려요.
        {'\n'}전화번호는 인증 및 부정 이용 방지를 위해 Firebase에서 처리됩니다.
        {isStubAuth ? '\n※ 개발 모드: 인증번호는 123456 입니다.' : ''}
      </Caption>

      <View style={styles.consentRow}>
        <Pressable onPress={() => setAccepted((value) => !value)} hitSlop={8}>
          <Ionicons
            name={accepted ? 'checkbox' : 'square-outline'}
            size={22}
            color={accepted ? colors.brand : colors.muted}
          />
        </Pressable>
        <Text style={styles.consentText}>
          만 18세 이상이며{' '}
          <Text
            style={styles.link}
            onPress={() => void Linking.openURL(config.legal.termsUrl)}
          >
            이용약관
          </Text>
          과{' '}
          <Text
            style={styles.link}
            onPress={() => void Linking.openURL(config.legal.privacyUrl)}
          >
            개인정보처리방침
          </Text>
          에 동의합니다.
        </Text>
      </View>

      <Field
        label="전화번호 (E.164)"
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
        editable={!sent}
        placeholder="+821012345678"
      />

      {sent && (
        <Field
          label="인증번호"
          value={code}
          onChangeText={setCode}
          keyboardType="number-pad"
          placeholder="6자리"
          maxLength={6}
        />
      )}

      <ErrorText message={error} />

      {sent ? (
        <PrimaryButton
          title="인증 확인"
          onPress={onConfirm}
          loading={busy}
          disabled={code.length < 6 || !accepted}
        />
      ) : (
        <PrimaryButton
          title="인증번호 받기"
          onPress={onSend}
          loading={busy}
          disabled={phone.trim().length < 11 || !accepted}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  consentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  consentText: {
    flex: 1,
    color: colors.inkSoft,
    fontSize: 13,
    lineHeight: 19,
  },
  link: {
    color: colors.brand,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
});
