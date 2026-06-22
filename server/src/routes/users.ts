// 유저/온보딩 라우트 — 모두 인증 필요. (화면 2~5 + 프로필 이미지)

import { Router } from 'express';
import { z } from 'zod';
import type {
  ApiSuccess,
  ProfileImageUploadTarget,
  UserMatchSettings,
  UserPublic,
} from '@sharelove/shared';

import { asyncHandler } from '../middleware/asyncHandler';
import { getUserId, requireAuth } from '../middleware/auth';
import { parseBody } from '../utils/validation';
import { createProfileImageUploadUrl } from '../config/firebase';
import * as userService from '../services/userService';

export const usersRouter = Router();
usersRouter.use(requireAuth);

const genderSchema = z.enum(['male', 'female', 'other']);

const birthDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD 형식이어야 합니다.')
  .refine((value) => {
    const birthDate = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(birthDate.getTime()) && birthDate.toISOString().slice(0, 10) === value;
  }, '유효한 생년월일을 입력해 주세요.')
  .refine((value) => {
    const today = new Date();
    const birthDate = new Date(`${value}T00:00:00.000Z`);
    let age = today.getUTCFullYear() - birthDate.getUTCFullYear();
    const beforeBirthday =
      today.getUTCMonth() < birthDate.getUTCMonth() ||
      (today.getUTCMonth() === birthDate.getUTCMonth() &&
        today.getUTCDate() < birthDate.getUTCDate());
    if (beforeBirthday) age -= 1;
    return age >= 18;
  }, 'ShareLove는 만 18세 이상만 이용할 수 있습니다.');

const basicInfoSchema = z.object({
  name: z.string().trim().min(1).max(40),
  birthDate: birthDateSchema,
  gender: genderSchema,
  region: z.string().trim().min(1).max(60),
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

const matchSettingsSchema = z.object({
  tags: tagsSchema.shape.tags,
  preferences: prefsSchema,
});

const uploadUrlSchema = z.object({
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
});
const imageUrlSchema = z.object({ url: z.string().url() });
const pushTokenSchema = z.object({ token: z.string().min(1).max(4096) });
const aiConsentSchema = z.object({
  accepted: z.boolean(),
  version: z.string().trim().min(1).max(40),
});
const deleteAccountSchema = z.object({ confirmation: z.literal('DELETE') });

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

usersRouter.get(
  '/me/match-settings',
  asyncHandler(async (req, res) => {
    const data = await userService.getMatchSettings(getUserId(req));
    const body: ApiSuccess<UserMatchSettings> = { ok: true, data };
    res.json(body);
  }),
);

usersRouter.put(
  '/me/match-settings',
  asyncHandler(async (req, res) => {
    const input = parseBody(matchSettingsSchema, req.body);
    const data = await userService.updateMatchSettings(getUserId(req), input);
    const body: ApiSuccess<UserMatchSettings> = { ok: true, data };
    res.json(body);
  }),
);

usersRouter.post(
  '/me/profile-image/upload-url',
  asyncHandler(async (req, res) => {
    const { contentType } = parseBody(uploadUrlSchema, req.body);
    const host = req.headers.host || 'localhost:4000';
    const data: ProfileImageUploadTarget = await createProfileImageUploadUrl(
      getUserId(req),
      contentType,
      host,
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

usersRouter.delete(
  '/me/push-token',
  asyncHandler(async (req, res) => {
    await userService.clearPushToken(getUserId(req));
    const body: ApiSuccess<{ cleared: true }> = { ok: true, data: { cleared: true } };
    res.json(body);
  }),
);

usersRouter.put(
  '/me/ai-consent',
  asyncHandler(async (req, res) => {
    const { accepted, version } = parseBody(aiConsentSchema, req.body);
    const data = await userService.setAiConsent(getUserId(req), accepted, version);
    const body: ApiSuccess<UserPublic> = { ok: true, data };
    res.json(body);
  }),
);

usersRouter.delete(
  '/me',
  asyncHandler(async (req, res) => {
    parseBody(deleteAccountSchema, req.body);
    await userService.deleteUserAccount(getUserId(req));
    const body: ApiSuccess<{ deleted: true }> = { ok: true, data: { deleted: true } };
    res.json(body);
  }),
);
