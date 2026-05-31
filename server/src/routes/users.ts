// 유저/온보딩 라우트 — 모두 인증 필요. (화면 2~5 + 프로필 이미지)

import { Router } from 'express';
import { z } from 'zod';
import type { ApiSuccess, ProfileImageUploadTarget, UserPublic } from '@sharelove/shared';

import { asyncHandler } from '../middleware/asyncHandler';
import { getUserId, requireAuth } from '../middleware/auth';
import { parseBody } from '../utils/validation';
import { createProfileImageUploadUrl } from '../config/firebase';
import * as userService from '../services/userService';

export const usersRouter = Router();
usersRouter.use(requireAuth);

const genderSchema = z.enum(['male', 'female', 'other']);

const basicInfoSchema = z.object({
  name: z.string().min(1).max(40),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD 형식이어야 합니다'),
  gender: genderSchema,
  region: z.string().min(1).max(60),
});

const tagsSchema = z.object({
  tags: z
    .array(
      z.object({
        category: z.enum(['food', 'hobby', 'lifestyle', 'mbti']),
        value: z.string().min(1),
      }),
    )
    .min(1)
    .max(30),
});

const prefsSchema = z
  .object({
    targetGender: genderSchema,
    ageMin: z.number().int().min(18).max(100),
    ageMax: z.number().int().min(18).max(100),
  })
  .refine((d) => d.ageMin <= d.ageMax, {
    message: 'ageMin 은 ageMax 이하여야 합니다',
    path: ['ageMin'],
  });

const uploadUrlSchema = z.object({ contentType: z.string().min(1) });
const imageUrlSchema = z.object({ url: z.string().url() });
const pushTokenSchema = z.object({ token: z.string().min(1) });

usersRouter.get(
  '/me',
  asyncHandler(async (req, res) => {
    const data = await userService.getUserPublic(getUserId(req));
    const body: ApiSuccess<UserPublic> = { ok: true, data };
    res.json(body);
  }),
);

usersRouter.patch(
  '/me/basic-info',
  asyncHandler(async (req, res) => {
    const input = parseBody(basicInfoSchema, req.body);
    const data = await userService.updateBasicInfo(getUserId(req), input);
    const body: ApiSuccess<UserPublic> = { ok: true, data };
    res.json(body);
  }),
);

usersRouter.put(
  '/me/tags',
  asyncHandler(async (req, res) => {
    const input = parseBody(tagsSchema, req.body);
    const data = await userService.setTags(getUserId(req), input);
    const body: ApiSuccess<UserPublic> = { ok: true, data };
    res.json(body);
  }),
);

usersRouter.put(
  '/me/preferences',
  asyncHandler(async (req, res) => {
    const input = parseBody(prefsSchema, req.body);
    const data = await userService.setPreferences(getUserId(req), input);
    const body: ApiSuccess<UserPublic> = { ok: true, data };
    res.json(body);
  }),
);

usersRouter.post(
  '/me/profile-image/upload-url',
  asyncHandler(async (req, res) => {
    const { contentType } = parseBody(uploadUrlSchema, req.body);
    const data: ProfileImageUploadTarget = await createProfileImageUploadUrl(
      getUserId(req),
      contentType,
    );
    const body: ApiSuccess<ProfileImageUploadTarget> = { ok: true, data };
    res.json(body);
  }),
);

usersRouter.put(
  '/me/profile-image',
  asyncHandler(async (req, res) => {
    const { url } = parseBody(imageUrlSchema, req.body);
    const data = await userService.setProfileImageUrl(getUserId(req), url);
    const body: ApiSuccess<UserPublic> = { ok: true, data };
    res.json(body);
  }),
);

usersRouter.put(
  '/me/push-token',
  asyncHandler(async (req, res) => {
    const { token } = parseBody(pushTokenSchema, req.body);
    await userService.setPushToken(getUserId(req), token);
    const body: ApiSuccess<{ saved: true }> = { ok: true, data: { saved: true } };
    res.json(body);
  }),
);
