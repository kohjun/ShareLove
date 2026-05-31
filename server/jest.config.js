/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  setupFiles: ['<rootDir>/jest.setup.ts'],
  testMatch: ['**/__tests__/**/*.test.ts', '**/?(*.)+(spec|test).ts'],
  moduleNameMapper: {
    // 워크스페이스 심링크 대신 소스 직접 매핑 → 테스트에 shared 빌드 불필요
    '^@sharelove/shared$': '<rootDir>/../shared/src/index.ts',
  },
  clearMocks: true,
};
