// 컴퓨터공학부 4개 트랙. id 는 프론트 트랙 탐색 화면(CareerEntry 의 TRACK_OPTIONS)과 같게 맞춘다.
export const TRACKS = [
  {
    id: "web",
    name: "웹공학트랙",
    summary: "웹사이트와 웹 서비스의 구조, 서버 개발. 웹프로그래밍, 웹서버프로그래밍, 웹프레임워크, 데이터베이스, 클라우드 컴퓨팅.",
  },
  {
    id: "data",
    name: "빅데이터트랙",
    summary: "데이터를 모으고 분석해 패턴을 찾는 일. 빅데이터기초, 빅데이터프로그래밍, 데이터마이닝, 데이터베이스설계, 인공지능.",
  },
  {
    id: "mobile",
    name: "모바일소프트웨어트랙",
    summary: "스마트폰 앱과 모바일 소프트웨어 개발. 안드로이드프로그래밍, iOS프로그래밍, 고급모바일프로그래밍, 모바일&스마트시스템.",
  },
  {
    id: "vr",
    name: "디지털콘텐츠·가상현실트랙",
    summary: "게임, 그래픽, 가상·증강현실 콘텐츠 제작. 컴퓨터그래픽스, 게임그래픽&애니메이션, 가상현실, XR 프로그래밍, 영상처리.",
  },
] as const;

export type TrackId = (typeof TRACKS)[number]["id"];

export function findTrack(id: string) {
  return TRACKS.find((t) => t.id === id) ?? null;
}

// 과목 코드 앞자리로 트랙 과목을 구분한다(학교 교과목 코드 체계: 트랙 코드 V021~V024 + 일련번호).
// V021 모바일, V022 빅데이터, V023 디지털콘텐츠·가상현실, V024 웹공학. 그 밖(V020, CTE, M02 등)은 공통 과목.
const TRACK_BY_CODE_PREFIX: Record<string, TrackId> = { V021: "mobile", V022: "data", V023: "vr", V024: "web" };

export function courseTrackId(courseId: string): TrackId | null {
  return TRACK_BY_CODE_PREFIX[courseId.slice(0, 4).toUpperCase()] ?? null;
}

// 응답용: 트랙 전용 과목이면 { id, name }, 공통 과목이면 null
export function courseTrack(courseId: string): { id: TrackId; name: string } | null {
  const id = courseTrackId(courseId);
  const track = id ? findTrack(id) : null;
  return track ? { id: track.id, name: track.name } : null;
}
