# 부기로드맵 백엔드 작업 목록

기준 커밋 `7d0f29d` · 로컬 `dev-be` · 목표는 1월 2일 핵심 화면 연동, 1월 3일 통합 점검, 1월 4일 제출이다.

## 다음 작업 · 화면 01 → 02 저장과 재조회

- [ ] **백엔드·AI** — 등록된 직무 1건의 ID와 설명을 확인한다. AI 담당과 직무 목록을 확정해 추가하고, 검색 결과가 없을 때의 화면 동작을 합의한다.
- [ ] **프론트·백엔드** — 가입·로그인 후 `GET /api/me`에서 프로필이 비어 있으면 `POST /api/me`로 생성한다. 화면 01에서 직무명과 함께 선택한 `jobId`를 보관한다.
- [ ] **프론트·백엔드** — `prototype-store.ts`의 로드맵 저장과 조회를 API에 연결한다. 화면 01에서 생성한 계획을 화면 02에서 열고, 새로고침·재로그인 후 학기와 상한이 유지되는지 확인한다. 다른 계정으로 전환하면 이전 사용자의 계획이 보이지 않아야 한다.

## 1순위 · 과목 담기와 이수 현황 (03·07)

- [ ] **백엔드** — 개발 DB에서 여러 과목을 동시에 담을 때 중복(409), 상한 초과(422), 요청 전체의 롤백을 검증한다.
- [ ] **프론트·백엔드** — 검색·추천 결과를 담기 API와 연결한다. 자료에 있는 개설(`listed`)과 예상 개설(`expected`)을 구분하고, 미개설(`none`) 처리와 추천 실패 시 검색 동작을 확인한다. 학점 초과 시 현재·추가 후·상한 학점을 표시한다.
- [ ] **백엔드** — 앱 배포 전에 기존 스키마가 있는 Supabase에 `supabase/migrations/202612280001_undo_course_completion.sql`을 적용한다. 함수가 없으면 완료 취소 요청은 503을 반환한다.
- [ ] **데이터 담당** — 입학년도·전공·트랙별 졸업요건과 출처를 확보하고 `track_rules`를 채운다. `scripts/load-courses.mjs` 재실행 시 기존 규칙이 빈 배열로 덮어써지지 않도록 먼저 보완한다.
- [ ] **프론트·백엔드** — 화면 07에서 학기별 결과와 졸업요건 진행률을 표시한다. 이수구분이 없는 과목은 완료 요청에 `creditCategory`를 전달한다.

## 구현 확인

체크 표시는 저장소에 구현된 항목을 뜻한다. 실제 계정으로 검증할 항목은 아래 통합 점검에 기록한다.

- [x] 이메일 가입·로그인·로그아웃, 세션 갱신, 프로필 조회·저장
- [x] 다학기 로드맵 생성·목록·상세·수정·삭제, 학기 추가와 상한 변경
- [x] 강의계획서 JSONL 적재 및 임베딩 스크립트, 과목 검색·상세·추천 API
- [x] 단일 항목 담기·이동·삭제, 중복·학점 상한 검사, 이수 상태 변경과 학기별 결과 API
- [x] 과목 일괄 담기, 이수 취소 트랜잭션 함수, 직무·비교과·졸업요건·진행률 조회 API
- [x] 공개 설정 조회·변경, 선배 로드맵 조회·복사, 포트폴리오 CRUD 및 한글 PDF 내보내기 API
- [x] 격리된 DB에서 동봉 SQL 테스트와 이수 취소 시 동일 학기 중복 완료·재수강 기록 보존 검증
- [x] Node.js 22에서 최신 코드 빌드와 린트 통과

Supabase 조회 시점 기준으로 과목 59개, 강의계획서 조각 937개(임베딩 937개), 직무 1개, 졸업요건 0개, 비교과 0개다.

### 화면 01·02 연동

로그인 세션이 필요하다. `GET /api/roadmaps`는 최근 수정순으로 `items`를 반환한다.

- `POST /api/roadmaps`에 `title`, `jobId`, `startTerm`, `endTerm`을 보낸다. 선택 필드 `creditLimit`의 기본값은 18이다. 성공하면 201과 `{ id }`를 반환하고 `Location`에 상세 경로를 담는다.
- `GET /api/roadmaps/{id}`의 `terms`는 학기순 배열이다. 각 학기에 `term`, `creditLimit`, `todos`가 있고 저장된 학기 메모는 `memo`에 담긴다.
- `PATCH /api/roadmaps/{id}`에 `title`이나 `jobId`를 보내거나 `{"term":"2027-2","creditLimit":18}`로 학기를 추가·변경한다. 성공 시 상세 형식을 반환한다. 동시 변경은 409로 응답하므로 다시 조회한다.
- `DELETE /api/roadmaps/{id}`는 성공 시 204를 반환한다.

### 화면 03·07 연동

- `POST /api/roadmaps/{id}/todos`는 단건이면 `{"type":"course","term":"2027-1","refId":"CTE0001"}`를 받고 항목 하나를 반환한다. 일괄 담기는 `{"term":"2027-1","courseIds":["CTE0001","CTE0002"]}`처럼 최대 100개를 한 번에 보내고 `{ items }`를 받는다.
- `PATCH /api/todos/{id}`로 학기를 옮기고 `DELETE /api/todos/{id}`로 제거한다.
- `PATCH /api/todos/{id}/status`에서 `planned`, `in_progress`, `done`을 처리한다. `GET /api/roadmaps/{id}/result`로 학기별 결과를 조회한다.

### 추가 API 연동

모든 요청에 로그인 세션이 필요하다. 잘못된 입력은 422, 다른 사용자의 비공개 항목 또는 없는 항목은 404로 응답한다.

| 요청 | 입력과 응답 |
| --- | --- |
| `GET /api/jobs?query=백엔드` | 직무명 부분 검색. 검색어를 생략하면 전체 목록을 `items`에 반환 |
| `GET /api/extracurriculars` | 선택 필터 `jobId`, `kind`(training, certificate, campus). 결과는 `items` |
| `GET /api/graduation-requirements?major=cs&admissionYear=2026` | 전공과 입학년도에 맞는 공통·트랙별 요건. 자료가 없으면 `status: unknown`과 빈 목록 |
| `GET /api/roadmaps/{id}/progress` | 학생 전체의 `totalCredits`, `requiredCredits`, `remainingCredits`, `requirements`. 총학점 기준이 없으면 필요·잔여 학점은 null |
| `GET /api/public-roadmaps` | 선택 필터 `jobId`, `major`, `page`, `pageSize`. 기본 20건, 최대 50건 |
| `GET /api/public-roadmaps/{id}` | 작성자가 허용한 학기별 항목을 `terms[].items`로 반환 |
| `POST /api/public-roadmaps/{id}/copy` | 직무가 비공개면 `targetJobId`를 지정한다. 201과 비공개 복사본의 `roadmapId`를 반환 |
| `GET, PUT /api/roadmaps/{id}/visibility` | PUT에는 `visibility`(public 또는 private)가 필수다. `showIdentity`(제목·직무), `showCourses`, `showActivities`, `showTermNotes`는 선택 불리언 |
| `GET, POST, PATCH /api/portfolios` | 목록·생성·수정. 생성은 `title` 필수, `intro`, `purpose`(career 또는 기본 counseling), `roadmapId`, `items` 선택. PATCH에는 `id` 필요 |
| `GET, PATCH, DELETE /api/portfolios/{id}` | 본인 포트폴리오 상세·부분 수정·삭제. 삭제 성공 시 204 |
| `GET /api/portfolios/{id}/export?format=pdf` | 저장된 제목·소개와 순서대로 담은 항목을 한글 PDF로 반환 |

포트폴리오의 각 항목은 `title`과 선택 필드 `description`, `link`(HTTP 또는 HTTPS), `selected`를 사용한다. 화면에서 교과·계획·프로젝트를 항목으로 변환해 저장한다. `selected: false`인 항목은 PDF에서 제외한다.

## 통합 점검 · 1월 3일

- [ ] ZIP 기본 스키마를 재현 가능한 마이그레이션으로 정리한다. 강의계획서 재적재 시 과목 중복과 기존 임베딩 손실 여부를 확인한다.
- [ ] 개발 DB에서 로그인 → 진로 설정 → 로드맵 생성 → 과목 추천·담기 → 이수 등록 → 진행률 반영까지 검증한다.
- [ ] 두 계정으로 타인 계획·이력 접근 차단, 세션 만료, 미등록 학기, 저장 실패 및 재시도를 확인한다.
- [ ] 변경분을 빌드·린트한 뒤 `dev`에서 프론트와 통합하고 배포 환경에서 핵심 흐름을 재검증한다.

## 후속 작업

- [ ] 2순위 (05·06) — 공개 범위 설정, 선배 로드맵 목록·상세·복사를 화면에 연결한다. 작성자 정보·개인 메모·이수 기록 제외와 복사본 비공개를 두 계정으로 확인한다.
- [ ] 3순위 (04) — 비교과 데이터를 확보하고 직무별 추천 조회와 기존 항목 담기를 연결한다.
- [ ] 4순위 (08·09) — 포트폴리오 저장·미리보기·PDF 내보내기를 연결한다.
- [ ] 자동 시간표와 커리어넷 연동 범위를 검토한다.
