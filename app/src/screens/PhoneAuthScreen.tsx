// 화면 1 — 전화번호 인증 (Firebase 전화 인증 추상화 위에서 동작; dev 는 stub).

import { useMemo, useState } from 'react';

import { Caption, ErrorText, Field, PrimaryButton, Screen, Title } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { createPhoneAuth, isStubAuth } from '../services/phoneAuth';

export function PhoneAuthScreen(): JSX.Element {
  const { signInWithIdToken } = useAuth();
  const flow = useMemo(() => createPhoneAuth(), []);

  const [phone, setPhone] = useState('+8210');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
        {isStubAuth ? '\n※ 개발 모드: 인증번호는 123456 입니다.' : ''}
      </Caption>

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
        <PrimaryButton title="인증 확인" onPress={onConfirm} loading={busy} disabled={code.length < 6} />
      ) : (
        <PrimaryButton title="인증번호 받기" onPress={onSend} loading={busy} disabled={phone.trim().length < 11} />
      )}
    </Screen>
  );
}
