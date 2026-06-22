import type { UserPublic } from '@sharelove/shared';

import { api } from '../api/endpoints';
import { fetchWithTimeout } from '../utils/fetchWithTimeout';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export async function uploadProfileImage(
  localUri: string,
  mimeType?: string | null,
): Promise<UserPublic> {
  const contentType = mimeType !== null && mimeType !== undefined && ALLOWED_TYPES.has(mimeType)
    ? mimeType
    : 'image/jpeg';
  const urlRes = await api.getImageUploadUrl(contentType);
  if (!urlRes.ok) throw new Error(urlRes.error.message);

  const fileRes = await fetchWithTimeout(localUri, undefined, 15_000);
  const blob = await fileRes.blob();
  if (blob.size <= 0 || blob.size > 5 * 1024 * 1024) {
    throw new Error('프로필 사진은 5MB 이하의 이미지여야 합니다.');
  }
  const put = await fetchWithTimeout(
    urlRes.data.uploadUrl,
    {
      method: 'PUT',
      headers: { 'Content-Type': contentType },
      body: blob,
    },
    60_000,
  );
  if (!put.ok) throw new Error(`업로드 실패 (${put.status})`);

  const saveRes = await api.setProfileImage(urlRes.data.publicUrl);
  if (!saveRes.ok) throw new Error(saveRes.error.message);
  return saveRes.data;
}
