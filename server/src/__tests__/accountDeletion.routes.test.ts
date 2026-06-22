import request from 'supertest';

jest.mock('../config/firebase', () => ({
  verifyFirebaseIdToken: jest.fn(),
  deleteFirebaseUser: jest.fn(),
}));
jest.mock('../services/userService', () => ({
  deleteUserAccountByFirebaseIdentity: jest.fn(),
}));

import {
  deleteFirebaseUser,
  verifyFirebaseIdToken,
} from '../config/firebase';
import { createApp } from '../app';
import { deleteUserAccountByFirebaseIdentity } from '../services/userService';

const mockedVerify = verifyFirebaseIdToken as jest.MockedFunction<
  typeof verifyFirebaseIdToken
>;
const mockedDeleteFirebaseUser = deleteFirebaseUser as jest.MockedFunction<
  typeof deleteFirebaseUser
>;
const mockedDeleteAccount =
  deleteUserAccountByFirebaseIdentity as jest.MockedFunction<
    typeof deleteUserAccountByFirebaseIdentity
  >;

const app = createApp();

beforeEach(() => {
  jest.clearAllMocks();
  mockedVerify.mockResolvedValue({
    uid: 'firebase-user-1',
    phone: '+821012345678',
  });
  mockedDeleteAccount.mockResolvedValue(true);
  mockedDeleteFirebaseUser.mockResolvedValue();
});

describe('GET /account-deletion', () => {
  it('캐시하지 않는 공개 계정 삭제 페이지를 반환한다', async () => {
    const res = await request(app).get('/account-deletion');

    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(res.text).toContain('ShareLove 계정 삭제');
  });
});

describe('POST /api/account-deletion/confirm', () => {
  it('Firebase 본인확인 후 기존 계정을 삭제한다', async () => {
    const res = await request(app)
      .post('/api/account-deletion/confirm')
      .send({ idToken: 'verified-token', confirmation: 'DELETE' });

    expect(res.status).toBe(200);
    expect(res.body.data.deleted).toBe(true);
    expect(mockedVerify).toHaveBeenCalledWith('verified-token');
    expect(mockedDeleteAccount).toHaveBeenCalledWith(
      'firebase-user-1',
      '+821012345678',
    );
    expect(mockedDeleteFirebaseUser).not.toHaveBeenCalled();
  });

  it('ShareLove 계정이 없으면 Firebase 인증 사용자도 정리한다', async () => {
    mockedDeleteAccount.mockResolvedValue(false);

    const res = await request(app)
      .post('/api/account-deletion/confirm')
      .send({ idToken: 'verified-token', confirmation: 'DELETE' });

    expect(res.status).toBe(200);
    expect(mockedDeleteFirebaseUser).toHaveBeenCalledWith('firebase-user-1');
  });

  it('명시적인 DELETE 확인값이 없으면 검증 전에 거부한다', async () => {
    const res = await request(app)
      .post('/api/account-deletion/confirm')
      .send({ idToken: 'verified-token', confirmation: 'NO' });

    expect(res.status).toBe(400);
    expect(mockedVerify).not.toHaveBeenCalled();
    expect(mockedDeleteAccount).not.toHaveBeenCalled();
  });
});
