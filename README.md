# 부기로드맵 (e-Advisor)

한성대학교 학생을 위한 학기별 진로 설계 및 로드맵 서비스의 **단일 레포지토리(Monorepo / Full-stack Next.js)** 입니다.

## 기술 스택

- **Framework**: Next.js (App Router)
- **Library**: React, TypeScript
- **Styling**: Tailwind CSS

---

## 브랜치 전략

프론트엔드와 백엔드가 단일 레포지토리에서 협업하므로, 역할별 통합 브랜치(`dev-fe`, `dev-be`)와 개발 최종 통합 브랜치(`dev`), 배포 브랜치(`main`)를 분리해 운영합니다.

### 브랜치 구성

| 브랜치 | 역할 | 설명 |
| :--- | :--- | :--- |
| `main` | 배포 브랜치 | 프론트엔드·백엔드 연동 및 최종 검증까지 완료된 **배포 가능한 완벽한 상태**만 유지합니다. |
| `dev` | 개발 최종 통합 브랜치 | `dev-fe`와 `dev-be`의 작업을 통합하여 API 연동 및 전체 흐름을 검증하는 개발 단계 최종 브랜치입니다. |
| `dev-fe` | 프론트엔드 개발 브랜치 | 프론트엔드 기능 브랜치들이 머지되는 프론트엔드 전용 개발 브랜치입니다. |
| `dev-be` | 백엔드 개발 브랜치 | 백엔드 기능 브랜치들이 머지되는 백엔드 전용 개발 브랜치입니다. |
| `feat-<기능명>` | 기능 개발 브랜치 | 개별 기능 단위 작업을 진행하는 브랜치입니다. (예: `feat-login`, `feat-roadmap-courses`, `feat-auth-api`) |

### 머지 흐름

```text
feat-<기능명>  ──(PR)──▶  dev-fe (프론트엔드)  ──┐
                                                 ├──(PR)──▶  dev (개발 최종 통합·연동)  ──(PR)──▶  main (배포)
feat-<기능명>  ──(PR)──▶  dev-be (백엔드)      ──┘
```

### 브랜치 네이밍 및 작업 규칙

1. **기능 브랜치 생성**
   - 프론트엔드 작업은 반드시 최신 `dev-fe`에서 분기합니다.
     ```bash
     git checkout dev-fe
     git pull origin dev-fe
     git checkout -b feat-<기능명>
     ```
   - 백엔드 작업은 반드시 최신 `dev-be`에서 분기합니다.
     ```bash
     git checkout dev-be
     git pull origin dev-be
     git checkout -b feat-<기능명>
     ```
2. **브랜치 네이밍 규칙**
   - 기능 개발: `feat-<기능명>` (예: `feat-start-page`, `feat-course-search`, `feat-roadmap-api`)
   - 버그 수정이 필요한 경우: `fix-<내용>` (예: `fix-header-link`)
   - 설정/구조 변경이 필요한 경우: `chore-<내용>` (예: `chore-folder-setup`)
   - 참고: Git은 `/`가 포함된 브랜치명(`dev/frontend`)과 동일한 상위 이름(`dev`)을 동시에 만들 수 없으므로, 계층 구분에는 하이픈(`-`)을 사용합니다.
3. **PR 및 머지 원칙**
   - `main`과 `dev` 브랜치에는 직접 커밋/푸시하지 않고 Pull Request(PR)를 통해 머지합니다.
   - `feat-*` → `dev-fe` 또는 `dev-be` 머지 전, `npm run build`와 `npm run lint` 통과를 확인합니다.
   - `dev`에서 프론트·백엔드 연동 테스트가 완전히 끝난 뒤에만 `main`으로 머지합니다.

---

## 프로젝트 구조

```text
public/
└── images/                     # 정적 이미지 에셋
src/
├── app/                        # Next.js App Router 페이지 및 API 라우트
│   ├── api/health/route.ts     # 헬스체크 API
│   ├── career/                 # 트랙·직무 탐색, 진로와 학업 조건
│   ├── login/                  # 로그인
│   ├── portfolio/              # 포트폴리오 편집 및 미리보기
│   ├── profile/                # 내 정보
│   ├── roadmap/                # 내 진로로드맵, 과목/비교과 추천, 이수 현황, 공개 설정
│   ├── senior-roadmaps/        # 선배 로드맵
│   ├── signup/                 # 회원가입 및 이메일 인증
│   └── status-preview/         # 상태 미리보기
├── components/
│   ├── layout/                 # 헤더 및 공용 페이지 레이아웃 컴포넌트
│   └── ui/                     # 공용 UI 컴포넌트
├── constants/                  # 라우트 경로 등 전역 상수
├── features/                   # 도메인별 기능 모듈 (start, auth, career, roadmap, senior, portfolio)
├── mocks/                      # FE 목업 응답과 예시 데이터
├── lib/                        # 공용 유틸리티 및 클라이언트 헬퍼
└── types/                      # 공통 도메인 타입 정의
```

---

## 프론트엔드 목업

화면에서 사용하는 예시 데이터는 [src/mocks](src/mocks)에 모아 둡니다. 필요한 파일에서 직접 가져옵니다.

| 확인할 데이터 | 파일 |
| --- | --- |
| 학생 정보 | `student.mock.ts`의 로드맵용 `meResponse`와 포트폴리오 시안용 `portfolioMeResponse` |
| 전공, 학기, 입학년도, 학점 상한 | `academic.mock.ts` |
| 관심사와 트랙, 직무 목록과 추천 예시 | `track.mock.ts`, `job.mock.ts`, `job-recommendations.mock.ts` |
| 교과목, 비교과, 졸업요건과 기존 이수 학점 | `course.mock.ts`, `activity.mock.ts`, `graduation.mock.ts` |
| 개인 및 선배 로드맵, 포트폴리오, 상태 미리보기 | `roadmap.mock.ts`, `senior.mock.ts`, `portfolio.mock.ts`, `preview.mock.ts` |
| 직무 및 교육과정 원본 목록 | `data/jobs.json`, `data/major-catalog.ts` |

추천 순위 계산, 이수율 계산, 화면 상태 변환과 저장은 각 기능의 `model/`에서 처리합니다.
브라우저에 로드맵이나 포트폴리오를 저장했다면 저장값이 초기 예시보다 우선합니다.
초기 데이터를 확인하려면 새 시크릿 창에서 미리보기를 엽니다.

## 시작하기

### 의존성 설치

```bash
npm install
```

### 개발 서버 실행

```bash
npm run dev
```

브라우저에서 [http://localhost:3000](http://localhost:3000)으로 접속해 확인할 수 있습니다.

### 빌드 및 코드 검증

```bash
npm run build
npm run lint
npm run test:auth
```

`test:auth`는 외부 계정이나 네트워크를 사용하지 않고 인증·API 오류 처리를 검증합니다. 화면별 기능 검증 결과와 아직 연결하지 않은 기능은 [기능 검증 보고서](docs/verification-report-2027-01-01.md)를 참고하세요.
