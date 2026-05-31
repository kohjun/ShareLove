import { ageFromBirthDate, isMutuallyEligible, pairKey } from '../utils/matching';

describe('ageFromBirthDate', () => {
  it('생일이 지난 경우', () => {
    expect(ageFromBirthDate(new Date('1995-03-01'), new Date('2026-05-31'))).toBe(31);
  });
  it('생일이 아직 안 지난 경우', () => {
    expect(ageFromBirthDate(new Date('1995-08-01'), new Date('2026-05-31'))).toBe(30);
  });
});

describe('isMutuallyEligible', () => {
  const female28 = {
    gender: 'female' as const,
    age: 28,
    targetGender: 'male' as const,
    ageMin: 27,
    ageMax: 35,
  };
  const male31 = {
    gender: 'male' as const,
    age: 31,
    targetGender: 'female' as const,
    ageMin: 25,
    ageMax: 30,
  };

  it('양방향 성별·나이대 충족 시 true', () => {
    expect(isMutuallyEligible(female28, male31)).toBe(true);
  });

  it('한쪽 나이 범위를 벗어나면 false', () => {
    expect(isMutuallyEligible(female28, { ...male31, age: 40 })).toBe(false);
  });

  it('성별 선호 불일치면 false', () => {
    expect(isMutuallyEligible(female28, { ...male31, gender: 'female' })).toBe(false);
  });
});

describe('pairKey', () => {
  it('순서가 달라도 동일한 키', () => {
    expect(pairKey('b', 'a')).toBe(pairKey('a', 'b'));
  });
});
