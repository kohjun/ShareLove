import { Router } from 'express';
import type { ApiSuccess, BlockedUserView } from '@sharelove/shared';

import { asyncHandler } from '../middleware/asyncHandler';
import { getUserId, requireAuth } from '../middleware/auth';
import { blockUser, listBlockedUsers, unblockUser } from '../services/blockService';

export const blocksRouter = Router();
blocksRouter.use(requireAuth);

blocksRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const data = await listBlockedUsers(getUserId(req));
    const body: ApiSuccess<BlockedUserView[]> = { ok: true, data };
    res.json(body);
  }),
);

blocksRouter.put(
  '/:userId',
  asyncHandler(async (req, res) => {
    await blockUser(getUserId(req), req.params.userId);
    const body: ApiSuccess<{ blocked: true }> = { ok: true, data: { blocked: true } };
    res.json(body);
  }),
);

blocksRouter.delete(
  '/:userId',
  asyncHandler(async (req, res) => {
    await unblockUser(getUserId(req), req.params.userId);
    const body: ApiSuccess<{ blocked: false }> = { ok: true, data: { blocked: false } };
    res.json(body);
  }),
);
