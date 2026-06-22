const verifyIdToken = jest.fn();

jest.mock('firebase-admin/app', () => ({
  cert: jest.fn(),
  getApps: jest.fn(() => [{}]),
  initializeApp: jest.fn(),
}));
jest.mock('firebase-admin/auth', () => ({
  getAuth: jest.fn(() => ({ verifyIdToken })),
}));

import { verifyFirebaseIdToken } from '../config/firebase';
import { AppError } from '../middleware/errorHandler';

beforeEach(() => {
  verifyIdToken.mockReset();
});

describe('verifyFirebaseIdToken', () => {
  it('전화번호가 포함된 Firebase ID 토큰만 허용한다', async () => {
    verifyIdToken.mockResolvedValue({
      uid: 'firebase-user-1',
      phone_number: '+821012345678',
    });

    await expect(verifyFirebaseIdToken('real-token')).resolves.toEqual({
      uid: 'firebase-user-1',
      phone: '+821012345678',
    });
  });

  it('전화번호가 없는 다른 로그인 공급자 토큰을 거부한다', async () => {
    verifyIdToken.mockResolvedValue({ uid: 'email-user' });

    await expect(verifyFirebaseIdToken('real-token')).rejects.toMatchObject<
      Partial<AppError>
    >({
      status: 401,
      code: 'PHONE_AUTH_REQUIRED',
    });
  });

  it('만료되거나 유효하지 않은 토큰을 401 도메인 오류로 변환한다', async () => {
    verifyIdToken.mockRejectedValue({ code: 'auth/id-token-expired' });

    await expect(verifyFirebaseIdToken('expired-token')).rejects.toMatchObject<
      Partial<AppError>
    >({
      status: 401,
      code: 'INVALID_FIREBASE_TOKEN',
    });
  });
});
