// Firebase 전화 인증 추상화.
//
// ⚠️ Firebase 전화 인증은 Expo Go 에서 동작하지 않는다 (네이티브 모듈 + dev build,
//    또는 폐기된 reCAPTCHA 웹 플로우 필요). 그래서 인터페이스로 분리하고
//    개발용 stub 를 기본 제공해 5화면 온보딩 흐름을 즉시 테스트할 수 있게 한다.
//
// 운영 전환: config.authMode === 'firebase' 일 때 @react-native-firebase/auth 의
//    signInWithPhoneNumber → confirm(code) → getIdToken() 으로 구현 교체.

import { config } from '../config/env';

export interface PhoneAuthFlow {
  /** 인증번호 발송 */
  sendCode(phoneE164: string): Promise<void>;
  /** 입력 코드 확인 → Firebase ID 토큰 반환 */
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
    // 서버 /auth/verify 는 실제 Firebase 토큰을 검증하므로,
    // Firebase 미설정 환경에서는 이 stub 토큰이 거부된다 (UI 흐름 테스트 전용).
    return `stub-id-token:${this.phone}`;
  }
}

export function createPhoneAuth(): PhoneAuthFlow {
  // TODO(Firebase): config.authMode === 'firebase' → 실제 구현 반환
  return new StubPhoneAuth();
}

export const isStubAuth = config.authMode === 'stub';
