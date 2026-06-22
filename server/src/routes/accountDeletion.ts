import { Router } from 'express';
import { z } from 'zod';
import type { ApiSuccess } from '@sharelove/shared';

import { verifyFirebaseIdToken, deleteFirebaseUser } from '../config/firebase';
import { asyncHandler } from '../middleware/asyncHandler';
import { rateLimit } from '../middleware/rateLimit';
import { deleteUserAccountByFirebaseIdentity } from '../services/userService';
import { parseBody } from '../utils/validation';

export const accountDeletionRouter = Router();

const confirmSchema = z.object({
  idToken: z.string().min(1).max(16_384),
  confirmation: z.literal('DELETE'),
});

accountDeletionRouter.post(
  '/confirm',
  rateLimit({
    namespace: 'web-account-deletion',
    limit: 5,
    windowSeconds: 15 * 60,
  }),
  asyncHandler(async (req, res) => {
    const { idToken } = parseBody(confirmSchema, req.body);
    const identity = await verifyFirebaseIdToken(idToken);
    const deleted = await deleteUserAccountByFirebaseIdentity(identity.uid, identity.phone);
    if (!deleted) {
      await deleteFirebaseUser(identity.uid);
    }
    const body: ApiSuccess<{ deleted: true }> = {
      ok: true,
      data: { deleted: true },
    };
    res.json(body);
  }),
);
