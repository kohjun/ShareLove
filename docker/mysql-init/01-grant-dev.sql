-- 로컬 개발 전용 — 신규 볼륨 초기화 시 1회 실행됨.
-- Prisma `migrate dev` 는 drift 감지를 위해 shadow database 를 생성/삭제하므로
-- 앱 유저에게 전역 권한이 필요하다. (운영은 `migrate deploy` 사용 → shadow DB 불필요)
-- 유저명은 .env.example 의 MYSQL_USER 기본값(sharelove)에 맞춤.
GRANT ALL PRIVILEGES ON *.* TO 'sharelove'@'%' WITH GRANT OPTION;
FLUSH PRIVILEGES;
