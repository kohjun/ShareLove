import request from 'supertest';

jest.mock('../services/reportService', () => ({ createReport: jest.fn() }));

import { createReport } from '../services/reportService';
import { createApp } from '../app';
import { signAccessToken } from '../utils/jwt';

const mockedCreate = createReport as jest.MockedFunction<typeof createReport>;
const app = createApp();
const token = signAccessToken({ sub: 'u1', tier: 'free' });
const auth = { Authorization: `Bearer ${token}` };

describe('POST /api/reports', () => {
  it('신고를 생성한다', async () => {
    mockedCreate.mockResolvedValue(undefined);
    const res = await request(app)
      .post('/api/reports')
      .set(auth)
      .send({ reportedUserId: 'u2', reason: '부적절한 언행' });
    expect(res.status).toBe(200);
    expect(mockedCreate).toHaveBeenCalledWith('u1', 'u2', '부적절한 언행');
  });

  it('자기 자신 신고는 400', async () => {
    const res = await request(app)
      .post('/api/reports')
      .set(auth)
      .send({ reportedUserId: 'u1', reason: 'x' });
    expect(res.status).toBe(400);
    expect(mockedCreate).not.toHaveBeenCalled();
  });

  it('인증 없으면 401', async () => {
    const res = await request(app).post('/api/reports').send({ reportedUserId: 'u2', reason: 'x' });
    expect(res.status).toBe(401);
  });

  it('공백뿐인 신고 사유는 거부한다', async () => {
    const res = await request(app)
      .post('/api/reports')
      .set(auth)
      .send({ reportedUserId: 'u2', reason: '   ' });
    expect(res.status).toBe(400);
    expect(mockedCreate).not.toHaveBeenCalled();
  });
});
