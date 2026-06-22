import { getUnsafeImageCategories } from '../services/imageModerationService';

describe('getUnsafeImageCategories', () => {
  it('LIKELY 이상인 성인물, 선정성, 폭력 카테고리를 반환한다', () => {
    expect(
      getUnsafeImageCategories({
        adult: 'LIKELY',
        racy: 5,
        violence: 'POSSIBLE',
      }),
    ).toEqual(['adult', 'racy']);
  });

  it('POSSIBLE 이하는 허용한다', () => {
    expect(
      getUnsafeImageCategories({
        adult: 'VERY_UNLIKELY',
        racy: 'UNLIKELY',
        violence: 3,
      }),
    ).toEqual([]);
  });
});
