# ShareLove 상용 출시 가이드

## 현재 구현된 출시 기반

- Firebase 네이티브 전화번호 인증과 서버 ID 토큰 검증
- RevenueCat 스토어 결제, 구매 복원, 서버 entitlement 재검증, webhook 동기화
- access/refresh JWT 분리, 운영 비밀값 검증, CORS 제한, Redis 요청 제한
- 만 18세 제한, 약관/개인정보 동의 버전 기록, 앱 내 계정 삭제
- 신고, 차단, 차단 사용자 재매칭 방지
- 탈퇴 시 사용자 연결만 익명화하고 신고 기록은 운영 증거로 보존
- 서버 인증을 거치는 MySQL 영속 채팅
- iOS/Android FCM 토큰 등록, foreground/background 알림, 알림 탭 딥링크
- 메시지 본문을 숨긴 채팅 푸시와 채팅방 딥링크
- 폐기된 FCM 토큰 자동 정리
- 포그라운드 위치만 사용하며 위치는 Redis TTL 캐시로만 보관
- Google Vision SafeSearch 프로필 이미지 검사와 비공개 다운로드 토큰
- 프로필 사진 교체 시 이전 Storage 객체 제거
- 가입 후 프로필·관심사·매칭 조건 수정
- 무료 일일 매칭 한도와 유료 동시 매칭 권한 서버 집행
- 외부 서비스 장애를 재시도하는 영속 계정 삭제 작업
- Firebase Web SMS 본인확인 기반 공개 계정 삭제 페이지
- 1024px 스토어 아이콘, Android adaptive icon, 앱 버전 1.0.0
- 전역 앱 오류 경계와 사용자 재시도 화면
- Docker 이미지, readiness/liveness 엔드포인트, GitHub Actions 검증
- 외부 API 타임아웃과 AI 엔진 장애 시 로컬 호환성 폴백
- Claude Haiku 4.5 고정 스냅샷과 규칙 기반 추천 폴백
- Anthropic 전송 전 별도 명시 동의, 동의 버전 기록, 앱 내 철회와 서버 강제 차단
- 공통 관심사·채팅처럼 양쪽 데이터가 포함되면 두 매칭 참여자 모두 동의한 경우에만 외부 AI 호출

## 외부 콘솔에서 반드시 준비할 값

코드만으로 생성할 수 없는 사업자 계정과 인증서다. 아래 값이 없으면 스토어용 네이티브 빌드는 완료되지 않는다.

1. Firebase
   - Android `google-services.json`
   - iOS `GoogleService-Info.plist`
   - Phone Authentication 활성화
   - Web App을 생성하고 `FIREBASE_WEB_API_KEY`, `FIREBASE_WEB_AUTH_DOMAIN`,
     `FIREBASE_WEB_APP_ID`를 서버에 등록
   - 공개 계정 삭제 페이지 도메인을 Firebase Authentication `Authorized domains`에 등록
   - Firebase SMS 지역 정책, 발송 한도, 예산 알림 설정
   - Android SHA-1/SHA-256, iOS APNs 키 등록
   - 서버용 서비스 계정과 Storage 버킷
2. RevenueCat
   - Apple/Google 앱 연결
   - `premium`, `vip` entitlement
   - `premium_monthly`, `vip_monthly` package
   - 공개 iOS/Android SDK 키와 서버 Secret API key
   - webhook Authorization 값을 `SUBSCRIPTION_WEBHOOK_SECRET`와 동일하게 설정
3. 법률/사업
   - 실제 서비스 도메인의 이용약관 URL
   - 개인정보처리방침 URL
   - 커뮤니티 가이드와 고객지원 URL
   - API 서버의 공개 HTTPS 계정 삭제 페이지를 사용
     (`https://<API 도메인>/account-deletion`)
   - `EXPO_PUBLIC_ACCOUNT_DELETION_URL`과 Google Play Console에 위 URL을 동일하게 등록
   - 사업자 정보, 고객지원 이메일, 환불/분쟁 처리 절차
   - 신고 기록 보존 기간과 법적 근거를 개인정보처리방침에 명시
   - Anthropic(공통 관심사, 지역·날씨, 최근 채팅 최대 20개), Google Vision,
     Firebase, RevenueCat의 처리 목적·전송 항목·보유 정책과 국외 이전 여부 명시
   - 한국 서비스라면 개인정보보호법, 위치정보법 및 전자상거래 관련 검토

## 운영 환경 필수값

`server/.env.example`과 `app/.env.example`을 기준으로 비밀 관리 서비스에 등록한다.

- 서버: `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET`, Firebase Admin/Web App,
  RevenueCat, 관리자/webhook 비밀값
- 앱: `EXPO_PUBLIC_API_URL`, Firebase 파일 시크릿, RevenueCat 공개 키, 약관 URL,
  `EXPO_PUBLIC_AI_CONSENT_VERSION`, `EXPO_PUBLIC_ACCOUNT_DELETION_URL`
- 서버와 앱의 `AI_CONSENT_VERSION`/`EXPO_PUBLIC_AI_CONSENT_VERSION`은 반드시 동일하게 배포한다.
- 운영 서버는 `NODE_ENV=production`, `ALLOW_STUB_PURCHASES=false`, `TRUST_PROXY=true`로 실행한다.
- 운영 서버는 실제 HTTPS CORS/법률 URL과 존재하는 Firebase 서비스 계정 파일이 아니면 부팅하지 않는다.

## 배포 순서

Node.js 22 이상을 사용한다.

```bash
npm ci
npm run prisma:generate -w @sharelove/server
npm run prisma:deploy -w @sharelove/server
npm run verify
docker build -f Dockerfile.server -t sharelove-server .
docker build -f Dockerfile.ai -t sharelove-ai .
```

앱은 `app/eas.json`의 `production` 프로필을 사용한다.
production EAS 빌드는 HTTPS API/법률 URL, Firebase 설정 파일, RevenueCat 키를 자동 검사한다.

```bash
cd app
npm ci
npx expo install --check
eas build --platform all --profile production
eas submit --platform all --profile production
```

## 출시 승인 전 수동 검증

- 실제 단말에서 SMS 인증, 재전송 제한, 탈퇴 후 재가입
- Apple Sandbox와 Google License Tester에서 Premium/VIP 구매, 갱신, 취소, 만료, 복원
- RevenueCat webhook 중복 전송과 지연 전송
- 두 사용자 매칭, 메시지, 신고, 차단, 차단 후 접근 거부
- 외부 AI 동의 전 미전송, 동의 후 Anthropic 호출, 프로필에서 철회 후 즉시 미전송
- 위치 거부/허용, 앱 백그라운드 전환, Redis TTL 만료
- FCM foreground/background/종료 상태 알림
- 계정 삭제 후 DB, Firebase Auth, RevenueCat 고객 데이터 삭제 확인
- 외부 계정 삭제 페이지에서 앱 재설치 없이 삭제 요청을 시작할 수 있는지 확인
- 부적절한 프로필 사진 거부와 안전한 사진 승인, 계정 삭제 후 Storage 객체 제거
- App Store/Play 데이터 안전성 설문이 실제 수집 항목과 일치하는지 확인

## 2026-06-15 로컬 검증 결과

- 루트 빌드, 앱 TypeScript 검사, 서버 Jest: 30개 스위트·119개 통과
- Android Expo production JS export: 1,592개 모듈 번들 성공
- Android SDK 36 debug APK 네이티브 컴파일·패키징 성공
- Expo Doctor: 18/18 통과
- AI 엔진 pytest: Docker 환경에서 10개 통과
- `sharelove-server:check`, `sharelove-ai:check` Docker 이미지 빌드 성공
- npm production audit: high/critical 0개

Expo와 Firebase Admin 하위 의존성에서 moderate 경고가 남아 있다. 현재 경로는
PostCSS 문자열 직렬화와 UUID의 선택적 buffer API에 관한 간접 의존성으로,
앱·서버 코드에서 해당 취약 API를 직접 사용하지 않는다. upstream 업데이트를
추적하며 CI는 high 이상을 즉시 실패시킨다.

## 아직 사람이 승인해야 하는 항목

- 법률 문서 최종 검토
- 프로필 사진 및 채팅 콘텐츠 운영 정책과 신고 대응 인력
- 스토어 메타데이터, 스크린샷, 연령 등급, 고객지원 연락처
- 운영 DB 백업/복구 훈련과 장애 알림 채널
