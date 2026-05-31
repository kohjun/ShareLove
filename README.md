# ShareLove 💫

AI 기반 **실시간 근거리 즉석 소개팅** 플랫폼 (MVP).
AI가 먼저 근처의 취향 맞는 상대를 발견해 알림 → 양방향 호감 시에만 매칭 공개 → 데이트 장소 추천.

> 앱 이름은 잠정적으로 저장소명인 **ShareLove** / 패키지 스코프 `@sharelove/*` 를 사용한다 (확정 시 일괄 변경).

---

## 아키텍처 (모노레포)

```
ShareLove/
├── app/         React Native (Expo) — iOS/Android 클라이언트
├── server/      Node.js + Express + TypeScript REST API
├── ai-engine/   Python FastAPI — 호환성 스코어링 엔진
├── shared/      공통 TypeScript 타입/상수 (단일 출처)
└── docker-compose.yml   MySQL · MongoDB · Redis (로컬 인프라)
```

```
   ┌──────────┐  REST   ┌──────────┐  HTTP   ┌────────────┐
   │   app    │────────▶│  server  │────────▶│ ai-engine  │
   │ (Expo)   │◀────────│ (Express)│◀────────│ (FastAPI)  │
   └──────────┘         └────┬─────┘         └────────────┘
        ▲ FCM/Firebase       │
        │                    ├── MySQL  (유저/매칭/구독)
        │                    ├── MongoDB(행동 로그)
        └── 채팅(RTDB)        └── Redis  (위치 캐시 TTL 5분)
```

`shared` 패키지는 `server` 와 `app` 양쪽이 import 하며, AI 계약(`types/ai.ts`)은 `ai-engine` 의 pydantic 모델과 1:1로 맞춘다.

---

## 사전 요구사항

| 도구 | 버전 |
|---|---|
| Node.js | ≥ 20 (개발 환경 24 확인) |
| Python | ≥ 3.11 (3.13 확인) |
| Docker | Compose v2 (MySQL/Mongo/Redis 로컬 구동) |

---

## 빠른 시작

```bash
# 0) 인프라 환경변수 준비 후 컨테이너 기동
cp .env.example .env
npm run infra:up                 # = docker compose up -d  (MySQL/Mongo/Redis)

# 1) JS 워크스페이스 설치 (shared + server)
npm install

# 2) shared 타입 빌드 (server/app 이 소비)
npm run build:shared

# 3) DB 스키마 적용 후 server 실행 (.env 준비 필요)
cp server/.env.example server/.env
npm run prisma:deploy -w @sharelove/server   # 커밋된 마이그레이션 적용 (shadow DB 불필요)
npm run dev:server                            # http://localhost:4000/api/health

# 4) ai-engine 실행
cd ai-engine
python -m venv .venv
.venv\Scripts\activate           # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000   # http://localhost:8000/health

# 5) app 실행 (Expo)
cd app
cp .env.example .env
npm install
npx expo install --fix           # 설치된 Expo SDK 에 RN/React 버전 정렬
npm start
```

`npm run dev` (루트) 로 shared 워치 빌드 + server 를 동시에 띄울 수 있다.

---

## 주요 npm 스크립트 (루트)

| 스크립트 | 설명 |
|---|---|
| `npm run build:shared` | shared 타입 패키지 빌드 |
| `npm run build` | shared → server 순차 빌드 |
| `npm run typecheck` | server 타입 검사 (strict) |
| `npm run dev` | shared 워치 + server 동시 실행 |
| `npm test` | server 테스트 (jest) |
| `npm run infra:up` / `infra:down` | 로컬 인프라 컨테이너 |

---

## 테스트

```bash
npm test                                   # server (jest + supertest)
cd ai-engine && pytest                     # ai-engine (호환성 스코어링)
```

---

## 핵심 원칙 / 제약

- **단방향 호감 비노출**: 상대의 `pass` 여부는 어떤 API 응답에도 포함하지 않는다. → `shared/types/match.ts` 의 `MatchStateView` 에 상대 응답 필드를 아예 두지 않음으로써 타입 차원에서 강제.
- **위치 개인정보 최소화**: GPS는 Redis TTL 5분 캐시만. DB 영구 저장 금지 (Redis 영속화 비활성).
- **알림 중복 방지**: 동일 두 유저 24시간 내 재알림 금지 (Redis 락 — Step 5).
- **타입 안전성**: TypeScript strict, `any` 금지. 환경변수는 zod 검증.
- **MVP 범위**: 규칙 기반 매칭 + 예약 딥링크. ML 학습/예약 API 직접 연동은 Phase 2.

---

## 구현 로드맵

- [x] **Step 1 — 프로젝트 초기 셋업** (모노레포/인프라/공통 타입/헬스 스켈레톤)
- [x] **Step 2 — 유저 온보딩 & 프로필** (백엔드: Prisma·Auth·프로필/태그/선호 API · 앱: React Navigation 5화면 온보딩 UI + 인증 컨텍스트)
- [x] **Step 3 — GPS 추적 & 근접 감지** (백엔드: Redis TTL 캐시·Haversine·500m 근접·`POST /location` · 앱: 포그라운드 watch + 백그라운드 task 위치 전송, 권한/플러그인)
- [x] **Step 4 — AI 매칭 엔진** (주기 배치: 근접×상호선호×ai-engine 호환성≥0.65 → 후보 + 24h 중복방지 락 · ai-engine 배치 엔드포인트 + 태그 폴백 스코어링)
- [x] **Step 5 — 매칭 알림 & 호감/만료** (백엔드: match_requests·호감/패스[단방향 비노출]·2h 만료·FCM · 앱: Tinder 스타일 스와이프 디스커버 · It's a Match 리빌 · 매칭 목록 · 하단 탭 · 프리미엄 디자인 시스템)
- [x] **Step 6 — 채팅** (Firebase RTDB 실시간 채팅 · 프리미엄 채팅 UI[버블/입력바] · 매칭→채팅 네비 · 티어 게이트 AI 대화주제[Claude 연동·폴백 규칙기반])
- [x] **Step 7 — 데이트 장소 추천** (PREMIUM: 공통태그×위치×시간×날씨 → Claude `claude-opus-4-8` 구조화 추천 3장 + 카카오/네이버 딥링크 · `ANTHROPIC_API_KEY` 없으면 규칙기반 · 프리미엄 시트 UI)
- [x] **Step 8 — 구독 관리** (구독 검증→`subscription_tier` 갱신 · 스토어 webhook[시크릿 가드] · `requirePremium` DB 게이트 · 앱: IAP stub 추상화 + 프리미엄 Paywall)
- [x] **Step 9 — 관리자 대시보드** (집계 통계 API[일별 알림·매칭 성사율·유료 전환율·대기 신고] · 신고 생성/관리 · 토큰 가드 + 최소 HTML 대시보드 `/admin` · 앱: 채팅 신고 액션)

> ✅ **MVP Step 1~9 전부 구현·검증 완료.**
