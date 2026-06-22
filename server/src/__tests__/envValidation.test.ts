import {
  mkdtempSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  isFirebaseAuthDomain,
  isFirebaseServiceAccountFile,
  isProductionHttpsUrl,
} from '../config/env';

describe('production environment validation', () => {
  it('실제 HTTPS URL만 허용한다', () => {
    expect(isProductionHttpsUrl('https://sharelove.example.org/terms')).toBe(true);
    expect(isProductionHttpsUrl('http://sharelove.example.org/terms')).toBe(false);
    expect(isProductionHttpsUrl('https://localhost/terms')).toBe(false);
    expect(isProductionHttpsUrl('https://example.com/terms')).toBe(false);
    expect(isProductionHttpsUrl('not-a-url')).toBe(false);
  });

  it('Firebase 서비스 계정의 필수 필드를 확인한다', () => {
    const directory = mkdtempSync(join(tmpdir(), 'sharelove-env-'));
    const validPath = join(directory, 'valid.json');
    const invalidPath = join(directory, 'invalid.json');
    writeFileSync(
      validPath,
      JSON.stringify({
        project_id: 'sharelove-prod',
        client_email: 'firebase-admin@example.org',
        private_key: '-----BEGIN PRIVATE KEY-----\nfake\n-----END PRIVATE KEY-----\n',
      }),
    );
    writeFileSync(invalidPath, JSON.stringify({ project_id: 'missing-fields' }));

    try {
      expect(isFirebaseServiceAccountFile(validPath)).toBe(true);
      expect(isFirebaseServiceAccountFile(invalidPath)).toBe(false);
      expect(isFirebaseServiceAccountFile(join(directory, 'missing.json'))).toBe(false);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it('CSP에 안전하게 넣을 수 있는 Firebase 인증 도메인만 허용한다', () => {
    expect(isFirebaseAuthDomain('sharelove-prod.firebaseapp.com')).toBe(true);
    expect(isFirebaseAuthDomain('auth.sharelove.co.kr')).toBe(true);
    expect(isFirebaseAuthDomain('https://sharelove-prod.firebaseapp.com')).toBe(false);
    expect(isFirebaseAuthDomain('localhost')).toBe(false);
    expect(isFirebaseAuthDomain('auth.example.com')).toBe(false);
    expect(isFirebaseAuthDomain("firebaseapp.com; script-src 'unsafe-inline'")).toBe(
      false,
    );
  });
});
