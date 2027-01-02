import { courseDetail } from "@/features/roadmap/model/course-mock";
import {
  jobsResponse,
  TRACK_OPTIONS,
} from "@/features/roadmap/model/mock-data";

export const interests = [
  { name: "게임 만들기", track: "vr" },
  { name: "웹 서비스 만들기", track: "web" },
  { name: "데이터 분석하기", track: "data" },
  { name: "모바일 앱 만들기", track: "mobile" },
];
export const courses = ["V020002", "V020001"].map((id) => ({
  id,
  name: courseDetail(id).name,
}));
export const courseOptions = [
  {
    name: `${courses[0].name} 외 ${courses.length - 1}과목`,
    ids: courses.map((course) => course.id),
  },
  ...courses.map((course) => ({ name: course.name, ids: [course.id] })),
];
export const quickJobs = [
  "backend-developer",
  "frontend-developer",
  "data-analyst",
  "game-client-developer",
];
export type Job = (typeof jobsResponse.items)[number];
export type RecommendationRequest = {
  interest?: string;
  trackId?: string;
  courseIds?: string[];
};

// 각 조건이 기여하는 직무 순위를 합산하는 로컬 목업.
const rankings: Record<string, string[]> = {
  vr: ["game-client-developer", "technical-artist", "game-planner"],
  web: ["backend-developer", "frontend-developer", "android-developer"],
  data: ["data-analyst", "backend-developer", "game-planner"],
  mobile: ["android-developer", "frontend-developer", "game-client-developer"],
  V020002: ["game-client-developer", "backend-developer", "data-analyst"],
  V020001: ["android-developer", "game-client-developer", "backend-developer"],
};
const examples: Record<string, { reason: string; firstProject: string }> = {
  "game-client-developer": {
    reason: "입력에 따라 캐릭터를 움직이고 게임 화면을 갱신하는 일을 해요.",
    firstProject:
      "키보드로 캐릭터를 움직여 아이템을 모으는 게임을 만들어 보세요.",
  },
  "technical-artist": {
    reason:
      "캐릭터에 관심이 있다면 동작과 표정에 생동감을 더하는 일을 살펴보세요.",
    firstProject:
      "캐릭터가 걷다가 뛰는 동작을 짧은 애니메이션으로 만들어 보세요.",
  },
  "game-planner": {
    reason: "플레이어의 목표와 조작 규칙을 정하고 스테이지를 설계해요.",
    firstProject: "난이도가 다른 세 스테이지의 규칙과 보상을 기획해 보세요.",
  },
  "backend-developer": {
    reason:
      "데이터를 저장하고 여러 사용자가 함께 쓰는 서비스의 기능을 구현해요.",
    firstProject: "게시글을 저장하고 검색하는 API를 만들어 보세요.",
  },
  "frontend-developer": {
    reason:
      "사용자가 직접 조작하는 화면을 만들고 원하는 정보를 쉽게 찾도록 도와요.",
    firstProject: "검색과 필터를 적용한 게시판 화면을 만들어 보세요.",
  },
  "data-analyst": {
    reason: "서비스 이용 기록에서 패턴을 발견하고 개선할 지점을 찾아요.",
    firstProject: "시간대별 도서관 이용량을 비교하는 차트를 만들어 보세요.",
  },
  "android-developer": {
    reason:
      "스마트폰의 위치와 센서 정보를 활용해 생활에 필요한 기능을 만들어요.",
    firstProject: "걸음 수를 날짜별로 기록하는 앱을 만들어 보세요.",
  },
};

export function recommendJobs({
  interest,
  trackId,
  courseIds = [],
}: RecommendationRequest) {
  const track = TRACK_OPTIONS.find((item) => item.id === trackId);
  const taken = courses.filter((course) => courseIds.includes(course.id));
  const topic = interests.find((item) => item.name === interest)?.track;
  const scores = new Map<string, number>();
  function add(key: string, weight: number) {
    rankings[key]?.forEach((id, index) =>
      scores.set(id, (scores.get(id) ?? 0) + (3 - index) * weight),
    );
  }
  if (topic) add(topic, 4);
  if (track) add(track.id, 3);
  taken.forEach((course) => add(course.id, 1));
  const recommendations = jobsResponse.items
    .filter((job) => scores.has(job.id))
    .sort((a, b) => (scores.get(b.id) ?? 0) - (scores.get(a.id) ?? 0))
    .slice(0, 3)
    .map((job) => {
      const { reason, firstProject } = examples[job.id];
      let explanation = reason;
      if (job.id === "game-client-developer" && taken.length === 2)
        explanation =
          "자료구조와 객체지향 수업에서 배운 코드로 캐릭터의 움직임을 구현해요.";
      if (job.id === "game-planner" && topic === "vr")
        explanation =
          "게임 만들기에 대한 관심을 조작 규칙과 스테이지 설계로 이어갈 수 있어요.";
      return { job, reason: explanation, firstProject };
    });
  return {
    recommendations,
    basis: {
      interest: interest ?? null,
      track: track ? { id: track.id, name: track.name } : null,
      courses: taken,
    },
  };
}
