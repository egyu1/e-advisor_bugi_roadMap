"use client";

// 내 로드맵 화면들이 함께 쓰는 저장소.
// 예전에는 브라우저 저장소(localStorage)의 예시 계획을 썼지만, 지금은 서버 API 에서 불러오고
// 바꿀 때마다 바로 서버에 저장한다. 화면은 예전과 같은 PreviewState 모양으로 읽는다.
import { useEffect, useSyncExternalStore } from "react";
import { api, ApiError, toApiError } from "@/lib/client/api";
import {
  EMPTY_STATE,
  categoryFromCode,
  rememberCourse,
  type CourseStatus,
  type PreviewSettings,
  type PreviewState,
  type ShareSettings,
} from "./prototype-data";

export type ApiTodoStatus = "planned" | "in_progress" | "done";
export const toApiStatus: Record<CourseStatus, ApiTodoStatus> = {
  planned: "planned",
  "in-progress": "in_progress",
  completed: "done",
};
const fromApiStatus: Record<ApiTodoStatus, CourseStatus> = {
  planned: "planned",
  in_progress: "in-progress",
  done: "completed",
};

export interface Profile {
  name: string;
  majorId: string;
  admissionYear: number;
  trackIds: string[];
  currentGrade: number | null;
  primaryRoadmapId: string | null;
  targetJobId: string | null;
}
export interface Me {
  id: string;
  email: string | null;
  profile: Profile | null;
}
export interface Job {
  id: string;
  name: string;
  description: string | null;
  skills: string[];
}
export interface Major {
  id: string;
  name: string;
  departmentName?: string;
}
interface ApiTodo {
  id: string;
  term: string;
  type: "course" | "extracurricular" | "custom";
  courseId: string | null;
  activityId: string | null;
  title: string | null;
  memo: string | null;
  status: ApiTodoStatus;
  course: {
    name: string;
    credits: number;
    offering?: string;
    creditCategory?: string | null;
  } | null;
  activity: { title: string } | null;
}
interface RoadmapDetail {
  id: string;
  title: string;
  jobId: string;
  description: string | null;
  visibility: "private" | "public";
  terms: { term: string; creditLimit: number; memo?: string | null; todos: ApiTodo[] }[];
}
interface Visibility {
  visibility: "private" | "public";
  showIdentity: boolean;
  showCourses: boolean;
  showActivities: boolean;
  showTermNotes: boolean;
  authorAlias?: string | null;
}

export type LoadStatus =
  | "loading"
  | "ready" // 로드맵까지 불러옴
  | "unauth" // 로그인 필요
  | "noprofile" // 학업 정보(프로필) 미입력
  | "noroadmap" // 로드맵 없음
  | "error";

interface Store {
  status: LoadStatus;
  error: string;
  me: Me | null;
  jobs: Job[];
  majors: Major[];
  roadmapId: string | null;
  data: PreviewState;
  /** 진로·학업 조건 화면에서 고르는 중인 값(저장 전) */
  draft: PreviewSettings | null;
  /** 서버에서 다시 불러올 때마다 1씩 는다(이수 현황 등 다른 응답을 새로 부를 때 쓴다) */
  version: number;
}

const listeners = new Set<() => void>();
let store: Store = {
  status: "loading",
  error: "",
  me: null,
  jobs: [],
  majors: [],
  roadmapId: null,
  data: EMPTY_STATE,
  draft: null,
  version: 0,
};
let loadedOnce = false;

function set(patch: Partial<Store>) {
  store = { ...store, ...patch };
  listeners.forEach((listener) => listener());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
const getStore = () => store;
const serverStore: Store = { ...store };

function toState(
  detail: RoadmapDetail,
  share: Visibility | null,
  me: Me,
  jobs: Job[],
  majors: Major[],
): PreviewState {
  const profile = me.profile;
  const first = detail.terms[0];
  for (const term of detail.terms)
    for (const todo of term.todos)
      if (todo.type === "course" && todo.courseId && todo.course)
        rememberCourse({
          id: todo.courseId,
          name: todo.course.name,
          credits: Number(todo.course.credits),
          category: categoryFromCode(todo.course.creditCategory),
        });
  return {
    version: 1,
    jobId: detail.jobId,
    description: detail.description,
    settings: {
      job: jobs.find((job) => job.id === detail.jobId)?.name ?? detail.jobId,
      major:
        majors.find((major) => major.id === profile?.majorId)?.name ??
        profile?.majorId ??
        "",
      admissionYear: profile ? String(profile.admissionYear) : "",
      startTerm: first?.term ?? "2027-1",
      creditLimit: first?.creditLimit ?? 18,
    },
    title: detail.title,
    semesters: detail.terms.map(({ term, creditLimit, memo, todos }) => ({
      id: term,
      creditLimit,
      memo: memo ?? "",
      courses: todos.flatMap((t) =>
        t.type === "course" && t.courseId
          ? [{ courseId: t.courseId, status: fromApiStatus[t.status], todoId: t.id }]
          : [],
      ),
      activityPlans: todos.flatMap((t) =>
        t.type === "course"
          ? []
          : [
              {
                activityId: t.activityId ?? undefined,
                title: t.activity?.title ?? t.title ?? "",
                memo: t.memo ?? "",
                todoId: t.id,
                status: fromApiStatus[t.status],
              },
            ],
      ),
    })),
    share: {
      visibility: share?.visibility ?? detail.visibility,
      title: share?.showIdentity ?? true,
      courses: share?.showCourses ?? true,
      activities: share?.showActivities ?? true,
      memos: share?.showTermNotes ?? false,
      authorAlias: share?.authorAlias ?? null,
    },
  };
}

async function load() {
  set({ status: store.status === "ready" ? "ready" : "loading", error: "" });
  try {
    const [me, jobs, majors] = await Promise.all([
      api<Me>("/api/me"),
      store.jobs.length
        ? Promise.resolve({ items: store.jobs })
        : api<{ items: Job[] }>("/api/jobs"),
      store.majors.length
        ? Promise.resolve({ items: store.majors })
        : api<{ items: Major[] }>("/api/majors"),
    ]);
    const base = { me, jobs: jobs.items, majors: majors.items };
    if (!me.profile) {
      set({ ...base, status: "noprofile", roadmapId: null, data: EMPTY_STATE });
      return;
    }
    const list = await api<{ items: { id: string }[]; primaryRoadmapId: string | null }>(
      "/api/roadmaps",
    );
    const id =
      list.items.find((item) => item.id === list.primaryRoadmapId)?.id ??
      list.items[0]?.id;
    if (!id) {
      set({ ...base, status: "noroadmap", roadmapId: null, data: EMPTY_STATE });
      return;
    }
    const [detail, share] = await Promise.all([
      api<RoadmapDetail>(`/api/roadmaps/${id}`),
      api<Visibility>(`/api/roadmaps/${id}/visibility`).catch(() => null),
    ]);
    set({
      ...base,
      status: "ready",
      version: store.version + 1,
      roadmapId: id,
      data: toState(detail, share, me, base.jobs, base.majors),
    });
  } catch (error) {
    const e = toApiError(error);
    set({ status: e.status === 401 ? "unauth" : "error", error: e.message });
  }
}

/** 저장 뒤 화면 갱신: 지금 로드맵 상세와 공개 설정만 다시 읽는다(내 정보·목록은 그대로). */
async function refreshDetail() {
  const id = store.roadmapId;
  if (!id || !store.me) return load();
  const [detail, share] = await Promise.all([
    api<RoadmapDetail>(`/api/roadmaps/${id}`),
    api<Visibility>(`/api/roadmaps/${id}/visibility`).catch(() => null),
  ]);
  set({
    status: "ready",
    version: store.version + 1,
    data: toState(detail, share, store.me, store.jobs, store.majors),
  });
}

/** 서버에서 다시 불러온다(저장 뒤 화면 갱신). */
export function reloadRoadmap() {
  loadedOnce = true;
  return load();
}
function ensureLoaded() {
  if (loadedOnce || typeof window === "undefined") return;
  void reloadRoadmap();
}

export function useRoadmapStore() {
  const value = useSyncExternalStore(subscribe, getStore, () => serverStore);
  useEffect(ensureLoaded, []);
  return value;
}
/** 화면이 읽는 로드맵(불러오기 전에는 빈 계획) */
export function usePrototype() {
  return useRoadmapStore().data;
}
/** 현재 학년: 저장한 학년이 있으면 그 값, 없으면 입학 연도로 계산(1~2월은 전년도, 1~4학년) */
export function currentGradeOf(profile: Profile | null | undefined): number | null {
  if (!profile) return null;
  if (profile.currentGrade) return profile.currentGrade;
  const now = new Date();
  const year = now.getMonth() < 2 ? now.getFullYear() - 1 : now.getFullYear();
  return Math.min(4, Math.max(1, year - profile.admissionYear + 1));
}
export function getRoadmapId() {
  return store.roadmapId;
}

/** 진로·학업 조건 화면에서 고르는 중인 값만 바꾼다(서버 저장 없음). */
export function updateDraft(update: (current: PreviewSettings) => PreviewSettings) {
  set({ draft: update(store.draft ?? store.data.settings) });
}
export function clearDraft() {
  set({ draft: null });
}

// ---- 저장 동작: 성공하면 서버에서 다시 불러오고, 실패하면 ApiError 를 돌려준다 ----

export type Result = { ok: true } | { ok: false; error: ApiError };

async function run(task: () => Promise<unknown>, reload = true): Promise<Result> {
  try {
    await task();
    if (reload) await refreshDetail();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: toApiError(error) };
  }
}
function requireId() {
  if (!store.roadmapId) throw new ApiError(404, "not_found", "로드맵을 먼저 만들어 주세요.");
  return store.roadmapId;
}

export const roadmapActions = {
  addTerm: (term: string, creditLimit: number) =>
    run(() => api(`/api/roadmaps/${requireId()}`, { method: "PATCH", body: { term, creditLimit } })),
  setTermLimit: (term: string, creditLimit: number) =>
    run(() => api(`/api/roadmaps/${requireId()}`, { method: "PATCH", body: { term, creditLimit } })),
  setTermMemo: (term: string, memo: string) =>
    run(() =>
      api(`/api/roadmaps/${requireId()}`, {
        method: "PATCH",
        body: { term, memo: memo.trim() ? memo.trim() : null },
      }),
    ),
  setDescription: (description: string) =>
    run(() =>
      api(`/api/roadmaps/${requireId()}`, {
        method: "PATCH",
        body: { description: description.trim() || null },
      }),
    ),
  addCourses: (term: string, courseIds: string[]) =>
    run(() =>
      api(`/api/roadmaps/${requireId()}/todos`, { method: "POST", body: { term, courseIds } }),
    ),
  addActivity: (term: string, activityId: string, memo: string) =>
    run(() =>
      api(`/api/roadmaps/${requireId()}/todos`, {
        method: "POST",
        body: { type: "extracurricular", term, refId: activityId, memo: memo.trim() || null },
      }),
    ),
  setTodoMemo: (todoId: string, memo: string) =>
    run(() => api(`/api/todos/${todoId}`, { method: "PATCH", body: { memo: memo.trim() || null } })),
  moveTodo: (todoId: string, term: string) =>
    run(() => api(`/api/todos/${todoId}`, { method: "PATCH", body: { term } })),
  deleteTodo: (todoId: string) => run(() => api(`/api/todos/${todoId}`, { method: "DELETE" })),
  setStatus: (todoId: string, status: CourseStatus) =>
    run(() =>
      api(`/api/todos/${todoId}/status`, { method: "PATCH", body: { status: toApiStatus[status] } }),
    ),
  saveShare: (share: ShareSettings) =>
    run(() =>
      api(`/api/roadmaps/${requireId()}/visibility`, {
        method: "PUT",
        body: {
          visibility: share.visibility,
          showIdentity: share.title,
          showCourses: share.courses,
          showActivities: share.activities,
          showTermNotes: share.memos,
          ...(share.authorAlias !== undefined ? { authorAlias: share.authorAlias } : {}),
        },
      }),
    ),
};

/** 학업 정보 저장(처음이면 등록) */
export async function saveProfile(values: {
  name?: string;
  majorId: string;
  admissionYear: number;
  currentGrade?: number | null;
  trackIds?: string[];
}): Promise<Result> {
  return run(async () => {
    if (store.me?.profile) {
      const { name, ...rest } = values;
      await api("/api/me", { method: "PATCH", body: name ? values : rest });
    } else {
      await api("/api/me", {
        method: "POST",
        body: { ...values, name: values.name || "학생" },
      });
    }
  }, false);
}

/** 새 로드맵을 만들고 대표 로드맵으로 지정한다. 시작 학기부터 3학기를 만든다. */
export async function createRoadmap(input: {
  title: string;
  jobId: string;
  startTerm: string;
  creditLimit: number;
}): Promise<Result> {
  const [year, semester] = input.startTerm.split("-").map(Number);
  const end = semester === 1 ? `${year + 1}-1` : `${year + 1}-2`;
  return run(async () => {
    const { id } = await api<{ id: string }>("/api/roadmaps", {
      method: "POST",
      body: {
        title: input.title,
        jobId: input.jobId,
        startTerm: input.startTerm,
        endTerm: end,
        creditLimit: input.creditLimit,
      },
    });
    await api("/api/me", { method: "PATCH", body: { primaryRoadmapId: id } });
    // 새 로드맵이 대표가 되었으니 목록부터 다시 읽는다
    await reloadRoadmap();
  }, false);
}

/** 선배 로드맵을 내 로드맵으로 복사하고 대표 로드맵으로 지정한다. */
export async function copyPublicRoadmap(
  publicId: string,
  body: { targetJobId?: string; startTerm?: string; creditLimit?: number },
) {
  try {
    const result = await api<{
      roadmapId: string;
      reviewItems: { term: string; courseId: string; name?: string; reasonCode: string }[];
    }>(`/api/public-roadmaps/${publicId}/copy`, { method: "POST", body });
    await api("/api/me", { method: "PATCH", body: { primaryRoadmapId: result.roadmapId } });
    await reloadRoadmap();
    return { ok: true as const, reviewItems: result.reviewItems };
  } catch (error) {
    return { ok: false as const, error: toApiError(error) };
  }
}
