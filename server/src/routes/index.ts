// 라우트 집약 — 향후 Step 별로 여기서 마운트.
//   Step 2: /auth, /users   Step 3: /location   Step 5: /matches   Step 8: /subscription

import { Router } from 'express';
import { healthRouter } from './health';
import { authRouter } from './auth';
import { usersRouter } from './users';
import { locationRouter } from './location';
import { matchesRouter } from './matches';
import { subscriptionRouter } from './subscription';
import { reportsRouter } from './reports';
import { adminRouter } from './admin';
import { blocksRouter } from './blocks';
import { accountDeletionRouter } from './accountDeletion';
import { env } from '../config/env';

export const apiRouter = Router();

apiRouter.use('/health', healthRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/users', usersRouter);
apiRouter.use('/location', locationRouter);
apiRouter.use('/matches', matchesRouter);
apiRouter.use('/subscription', subscriptionRouter);
apiRouter.use('/reports', reportsRouter);
apiRouter.use('/admin', adminRouter);
apiRouter.use('/blocks', blocksRouter);
apiRouter.use('/account-deletion', accountDeletionRouter);

// local mock upload endpoint for physical device image uploads in development
if (env.NODE_ENV !== 'production') {
  apiRouter.put('/local-upload', (_req, res) => {
    res.status(200).json({ ok: true });
  });
}
