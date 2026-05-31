// Monorepo Metro 설정 — /shared 패키지를 워크스페이스 루트에서 감지/해석.
// (Expo monorepo 공식 가이드 기반)
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '..');

const config = getDefaultConfig(projectRoot);

// shared 소스 변경 감지
config.watchFolders = [workspaceRoot];

// node_modules 탐색 경로: app → 루트 순
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
];
config.resolver.disableHierarchicalLookup = true;

module.exports = config;
