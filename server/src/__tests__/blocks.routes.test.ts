import request from 'supertest';

jest.mock('../services/blockService', () => ({
  blockUser: jest.fn(),
  unblockUser: jest.fn(),
  listBlockedUsers: jest.fn(),
  areUsersBlocked: jest.fn(),
}));

import * as blockService from '../services/blockService';
import { createApp } from '../app';
import { signAccessToken } from '../utils/jwt';

const app = createApp();
const auth = { Authorization: `Bearer ${signAccessToken({ sub: 'u1', tier: 'free' })}` };
const mockedList = blockService.listBlockedUsers as jest.MockedFunction<
  typeof blockService.listBlockedUsers
>;
const mockedUnblock = blockService.unblockUser as jest.MockedFunction<
  typeof blockService.unblockUser
>;

describe('block routes', () => {
  it('GET /api/blocks returns the current user block list', async () => {
    mockedList.mockResolvedValue([
      {
        id: 'u2',
        name: '차단 사용자',
        profileImageUrl: null,
        blockedAt: '2026-06-15T00:00:00.000Z',
      },
    ]);

    const res = await request(app).get('/api/blocks').set(auth);

    expect(res.status).toBe(200);
    expect(res.body.data[0].id).toBe('u2');
    expect(mockedList).toHaveBeenCalledWith('u1');
  });

  it('DELETE /api/blocks/:userId unblocks only for the current user', async () => {
    mockedUnblock.mockResolvedValue();

    const res = await request(app).delete('/api/blocks/u2').set(auth);

    expect(res.status).toBe(200);
    expect(res.body.data.blocked).toBe(false);
    expect(mockedUnblock).toHaveBeenCalledWith('u1', 'u2');
  });
});
