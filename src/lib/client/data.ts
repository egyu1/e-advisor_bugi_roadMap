"use client";

// 화면에서 함께 쓰는 서버 데이터 형식과 불러오기 훅.
import { useApi } from "./api";

export type TodoStatus = "planned" | "in_progress" | "done";
export type TodoType = "course" | "extracurricular" | "custom";

export interface Todo {
  id: string;
  term: string;
  type: TodoType;
  courseId: string | null;
  activityId: string | null;
  section: string | null;
  title: string | null;
  memo: string | null;
  position: number;
  status: TodoStatus;
  course: { name: string; credits: number | string } | null;
  activity: { title: string } | null;
}
export interface RoadmapTerm {
  term: string;
  creditLimit: number;
  memo?: string | null;
  todos: Todo[];
}
export interface RoadmapSummary {
  id: string;
  title: string;
  jobId: string;
  visibility: "private" | "public";
  updatedAt: string;
}
export interface RoadmapDetail extends RoadmapSummary {
  terms: RoadmapTerm[];
}
export interface Job {
  id: string;
  name: string;
  description: string | null;
  skills: string[] | null;
}
export interface Profile {
  name: string;
  majorId: string;
  admissionYear: number;
  trackIds: string[];
  currentGrade: number | null;
}
export interface Me {
  id: string;
  email: string | null;
  profile: Profile | null;
}
export interface Requirement {
  requirementId: string;
  category: string;
  trackId: string | null;
  requiredCredits: number;
  earned: number;
  remaining: number;
  satisfied: boolean;
}
export interface Progress {
  roadmapId: string;
  totalCredits: number;
  requiredCredits: number | null;
  remainingCredits: number | null;
  status: "available" | "unknown";
  requirements: Requirement[];
}

export const STATUS_LABELS: Record<TodoStatus, string> = {
  planned: "계획",
  in_progress: "수강 중",
  done: "이수 완료",
};

export const CATEGORY_LABELS: Record<string, string> = {
  total: "총 학점",
  major_required: "전공필수",
  major_elective: "전공선택",
  general: "교양",
  other: "기타",
};

export function credits(todo: Todo) {
  return Number(todo.course?.credits ?? 0);
}
export function todoName(todo: Todo) {
  return todo.course?.name ?? todo.activity?.title ?? todo.title ?? "이름 없는 항목";
}
export function termCredits(term: RoadmapTerm) {
  return term.todos.filter((t) => t.type === "course").reduce((sum, t) => sum + credits(t), 0);
}
export function termLabel(term: string) {
  const [year, semester] = term.split("-");
  return `${year}년 ${semester}학기`;
}
export function nextTerm(term: string) {
  const [year, semester] = term.split("-").map(Number);
  return semester === 1 ? `${year}-2` : `${year + 1}-1`;
}

export function useMe() {
  return useApi<Me>("/api/me");
}
export function useJobs() {
  const result = useApi<{ items: Job[] }>("/api/jobs");
  return { ...result, jobs: result.data?.items ?? [] };
}

/** 가장 최근에 수정한 내 로드맵 한 개를 현재 로드맵으로 쓴다. */
export function useCurrentRoadmap() {
  const list = useApi<{ items: RoadmapSummary[] }>("/api/roadmaps");
  const id = list.data?.items[0]?.id ?? null;
  const detail = useApi<RoadmapDetail>(id ? `/api/roadmaps/${id}` : null);
  return {
    roadmap: detail.data && detail.data.id === id ? detail.data : undefined,
    empty: !!list.data && list.data.items.length === 0,
    loading: list.loading || detail.loading || (!!id && !detail.data && !detail.error),
    error: list.error ?? detail.error,
    reload: () => {
      list.reload();
      detail.reload();
    },
  };
}

export type ActivityKind = "project" | "award" | "certificate";
export interface ActivityFile {
  path: string;
  caption?: string;
  name?: string;
  url: string | null;
}
export interface Activity {
  id: string;
  kind: ActivityKind;
  term: string | null;
  title: string;
  startedOn: string | null;
  endedOn: string | null;
  role: string | null;
  teamSize: string | null;
  achievedOn: string | null;
  organization: string | null;
  awardRank: string | null;
  awardType: "team" | "individual" | null;
  relatedProjectId: string | null;
  description: string | null;
  link: string | null;
  photos: ActivityFile[];
  attachments: ActivityFile[];
}
export const KIND_LABELS: Record<ActivityKind, string> = {
  project: "프로젝트",
  award: "수상",
  certificate: "자격증",
};
export function useActivities() {
  const result = useApi<{ items: Activity[] }>("/api/activities");
  return { ...result, activities: result.data?.items ?? [] };
}
/** 카드에 보여 줄 날짜 문구(프로젝트는 기간, 수상·자격증은 날짜) */
export function activityDate(a: Activity) {
  const ym = (d: string | null) => (d ? d.slice(0, 7).replace("-", ".") : "");
  if (a.kind === "project") return [ym(a.startedOn), ym(a.endedOn)].filter(Boolean).join(" – ");
  return ym(a.achievedOn);
}
