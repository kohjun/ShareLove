import type { FirebaseAuthTypes } from '@react-native-firebase/auth';

import { config } from '../config/env';

export interface PhoneAuthFlow {
  sendCode(phoneE164: string): Promise<void>;
  confirmCode(code: string): Promise<string>;
}

const DEV_CODE = '123456';

class StubPhoneAuth implements PhoneAuthFlow {
  private phone = '';

  async sendCode(phoneE164: string): Promise<void> {
    this.phone = phoneE164;
  }

  async confirmCode(code: string): Promise<string> {
    if (code !== DEV_CODE) {
      throw new Error(`인증번호가 올바르지 않습니다 (개발용 코드: ${DEV_CODE})`);
    }
    return `stub-id-token:${this.phone}`;
  }
}

class FirebasePhoneAuth implements PhoneAuthFlow {
  private confirmation: FirebaseAuthTypes.ConfirmationResult | null = null;

  async sendCode(phoneE164: string): Promise<void> {
    const { getAuth, signInWithPhoneNumber } = await import('@react-native-firebase/auth');
    this.confirmation = await signInWithPhoneNumber(getAuth(), phoneE164);
  }

  async confirmCode(code: string): Promise<string> {
    if (this.confirmation === null) {
      throw new Error('먼저 인증번호를 요청해 주세요.');
    }
    const credential = await this.confirmation.confirm(code);
    if (credential === null) {
      throw new Error('인증을 완료하지 못했습니다.');
    }
    return credential.user.getIdToken(true);
  }
}

export function createPhoneAuth(): PhoneAuthFlow {
  return config.authMode === 'firebase' ? new FirebasePhoneAuth() : new StubPhoneAuth();
}

export const isStubAuth = config.authMode === 'stub';
