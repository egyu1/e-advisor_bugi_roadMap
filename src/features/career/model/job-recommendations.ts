import {
  courses,
  interests,
  rankings,
  examples,
} from "@/mocks/job-recommendations.mock";
import { jobsResponse } from "@/mocks/job.mock";
import { TRACK_OPTIONS } from "@/mocks/track.mock";

export type Job = (typeof jobsResponse.items)[number];
export type RecommendationRequest = {
  interest?: string;
  trackId?: string;
  courseIds?: string[];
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
