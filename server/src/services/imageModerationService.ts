import { ImageAnnotatorClient } from '@google-cloud/vision';

import { env } from '../config/env';
import { AppError } from '../middleware/errorHandler';

type Likelihood = number | string | null | undefined;

export interface SafeSearchResult {
  adult?: Likelihood;
  racy?: Likelihood;
  violence?: Likelihood;
}

let cachedClient: ImageAnnotatorClient | undefined;

function getClient(): ImageAnnotatorClient {
  if (cachedClient === undefined) {
    cachedClient = new ImageAnnotatorClient({
      keyFilename: env.FIREBASE_SERVICE_ACCOUNT_PATH,
    });
  }
  return cachedClient;
}

function isLikely(value: Likelihood): boolean {
  return value === 4 || value === 5 || value === 'LIKELY' || value === 'VERY_LIKELY';
}

export function getUnsafeImageCategories(result: SafeSearchResult): string[] {
  return (['adult', 'racy', 'violence'] as const).filter((category) =>
    isLikely(result[category]),
  );
}

export async function assertProfileImageIsSafe(gcsUri: string): Promise<void> {
  try {
    const [response] = await getClient().safeSearchDetection(gcsUri);
    const responseError = response.error?.message;
    if (typeof responseError === 'string' && responseError !== '') {
      throw new Error(responseError);
    }

    const annotation = response.safeSearchAnnotation;
    if (annotation === null || annotation === undefined) {
      throw new Error('SafeSearch annotation is missing');
    }

    const unsafeCategories = getUnsafeImageCategories(annotation);
    if (unsafeCategories.length > 0) {
      throw new AppError(
        400,
        'UNSAFE_PROFILE_IMAGE',
        '성적이거나 폭력적인 이미지는 프로필 사진으로 사용할 수 없습니다.',
      );
    }
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(
      503,
      'IMAGE_MODERATION_UNAVAILABLE',
      '이미지 안전성 검사를 완료하지 못했습니다. 잠시 후 다시 시도해 주세요.',
    );
  }
}
