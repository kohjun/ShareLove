// 스캐폴드 스모크 테스트 — 앱 팩토리 + 헬스 라우트 + 404 봉투 검증.
// (매칭 플로우 핵심 경로 단위 테스트는 Step 5 에서 추가)

import request from 'supertest';
import { createApp } from '../app';

const app = createApp();

describe('GET /api/health', () => {
  it('200 과 ok=true 봉투를 반환한다', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.service).toBe('sharelove-server');
  });
});

describe('알 수 없는 경로', () => {
  it('404 와 NOT_FOUND 에러 봉투를 반환한다', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.ok).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
