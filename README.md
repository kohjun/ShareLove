# ShareLove

AI 기반 실시간 근거리 매칭 iOS/Android 서비스다. Firebase 전화 인증, 위치 기반 후보 탐색, 양방향 매칭, 영속 채팅, 신고·차단, RevenueCat 구독과 계정 삭제를 포함한다.

코드는 상용 배포 구조로 준비되어 있지만 Firebase, RevenueCat, 스토어 계정, 법률 문서와 운영 인력은 별도로 설정해야 한다. 실제 출시 절차는 [상용 출시 가이드](docs/COMMERCIAL_RELEASE.md)를 따른다.

## 구조

```text
ShareLove/
├── app/         Expo + React Native iOS/Android 앱
├── server/      Express + TypeScript REST API
├── ai-engine/   FastAPI 호환성 점수 엔진
├── shared/      앱/서버 공통 타입과 상수
└── docker-compose.yml
```

```text
App
 ├─ Firebase Auth / FCM
 ├─ RevenueCat
 └─ HTTPS API
      ├─ MySQL: 사용자, 매칭, 채팅, 신고, 차단, 구독 상태
      ├─ Redis: 위치 TTL, 요청 제한, 중복 알림 방지
      ├─ Firebase Storage + Vision SafeSearch
      └─ FastAPI AI engine
```

## 요구사항

- Node.js 22 이상
- Docker Compose v2
- Python 3.12 권장, 또는 `Dockerfile.ai` 사용
- 실제 모바일 빌드용 Firebase 및 RevenueCat 자격증명

## 로컬 실행

```bash
cp .env.example .env
docker compose up -d

npm ci
cp server/.env.example server/.env
npm run prisma:generate -w @sharelove/server
npm run prisma:deploy -w @sharelove/server
npm run dev
```

AI 엔진:

```bash
docker build -f Dockerfile.ai -t sharelove-ai .
docker run --rm -p 8000:8000 sharelove-ai
```

모바일 앱:

```bash
cd app
cp .env.example .env
npm ci
npm start
```

Firebase 네이티브 인증·메시징과 스토어 결제는 Expo Go가 아닌 development build 또는 EAS build가 필요하다.

## 검증

```bash
npm run verify
npx expo-doctor
docker build -f Dockerfile.server -t sharelove-server .
docker build -f Dockerfile.ai -t sharelove-ai .
```

현재 회귀 기준:

- 서버 Jest 119개
- AI 엔진 pytest 10개
- Expo Doctor 18/18
- Android production JS export
- 서버·AI Docker 이미지 빌드
- 프로덕션 npm audit high/critical 0개

## 핵심 보호 장치

- access/refresh JWT 용도 분리와 정지 사용자 차단
- 운영 CORS, Redis 요청 제한, 비밀값 부팅 검증
- 만 18세 제한과 약관/개인정보 동의 버전 기록
- 외부 AI 전송 별도 동의, 버전 기록, 앱 내 철회와 서버 강제 차단
- 차단 사용자 재매칭 및 채팅 접근 방지
- 가입 후 관심사·매칭 조건 수정
- 프로필 이미지 형식·용량·SafeSearch 검사
- 위치 데이터 Redis TTL 보관, 백그라운드 위치 수집 없음
- RevenueCat entitlement 서버 재검증과 webhook 인증
- FCM 알림 탭 딥링크와 폐기 토큰 자동 정리
- 앱 내 계정 삭제 및 Firebase Auth/Storage/RevenueCat 데이터 재시도 제거
- Firebase SMS 본인확인 기반 공개 계정 삭제 페이지와 요청 제한
- Google Play용 앱 외부 계정 삭제 URL production 빌드 검증

## 운영 엔드포인트

- `GET /api/health/live`: 프로세스 생존 확인
- `GET /api/health/ready`: MySQL·Redis 준비 상태
- `GET /account-deletion`: 앱 설치 없이 사용하는 공개 계정 삭제 페이지
- `GET /admin`: 운영 관리자 화면

모든 운영 비밀값과 외부 콘솔 설정은 저장소에 커밋하지 않는다.
