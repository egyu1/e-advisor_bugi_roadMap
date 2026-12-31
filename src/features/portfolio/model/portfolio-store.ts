"use client";

// 포트폴리오 초안: 편집·미리보기 화면이 함께 쓰는 메모리 상태 + 서버(/api/portfolios) 저장.
// 서버 items 에는 kind 를 붙여 저장한다: project(직접 추가), course(이수 완료 교과), plan(학업 계획 요약).
import { useSyncExternalStore } from "react";
import type { PortfolioPreviewMode } from "@/types/domain";
import { api } from "@/lib/client/api";

export interface PortfolioProject {
  id: string;
  title: string;
  description: string;
  link: string;
  selected: boolean;
}
export interface PortfolioDraft {
  id: string | null;
  title: string;
  introduction: string;
  mode: PortfolioPreviewMode;
  includePlan: boolean;
  selectedCourseIds: string[];
  projects: PortfolioProject[];
}
type ServerItem = {
  kind?: "project" | "course" | "plan";
  id?: string;
  courseId?: string;
  title: string;
  description?: string;
  link?: string;
  selected?: boolean;
};
type ServerPortfolio = {
  id: string;
  title: string;
  intro: string | null;
  purpose: PortfolioPreviewMode;
  items: ServerItem[];
  roadmapId: string | null;
};

const EMPTY: PortfolioDraft = {
  id: null,
  title: "나의 포트폴리오",
  introduction: "",
  mode: "counseling",
  includePlan: true,
  selectedCourseIds: [],
  projects: [],
};

type State = { status: "idle" | "loading" | "ready" | "error"; draft: PortfolioDraft; error?: string };
let state: State = { status: "idle", draft: EMPTY };
const listeners = new Set<() => void>();
function set(next: State) {
  state = next;
  listeners.forEach((l) => l());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
const SERVER_STATE: State = { status: "idle", draft: EMPTY };

function fromServer(p: ServerPortfolio): PortfolioDraft {
  const items = Array.isArray(p.items) ? p.items : [];
  return {
    id: p.id,
    title: p.title,
    introduction: p.intro ?? "",
    mode: p.purpose,
    includePlan: items.find((i) => i.kind === "plan")?.selected ?? true,
    selectedCourseIds: items.filter((i) => i.kind === "course" && i.courseId && i.selected !== false).map((i) => i.courseId!),
    projects: items
      .filter((i) => !i.kind || i.kind === "project")
      .map((i, index) => ({
        id: i.id ?? `project-${index}`,
        title: i.title,
        description: i.description ?? "",
        link: i.link ?? "",
        selected: i.selected !== false,
      })),
  };
}

/** 첫 사용 때 서버에서 내 포트폴리오(첫 번째)를 불러온다. */
export function loadPortfolio(force = false) {
  if (!force && (state.status === "loading" || state.status === "ready")) return;
  set({ ...state, status: "loading", error: undefined });
  api<{ items: ServerPortfolio[] }>("/api/portfolios").then(
    (data) => set({ status: "ready", draft: data.items[0] ? fromServer(data.items[0]) : EMPTY }),
    (e: { status?: number; message?: string }) =>
      set({
        ...state,
        status: "error",
        error: e?.status === 401 ? "로그인이 필요합니다." : (e?.message ?? "포트폴리오를 불러오지 못했습니다."),
      }),
  );
}

export function usePortfolioState() {
  return useSyncExternalStore(subscribe, () => state, () => SERVER_STATE);
}
export function usePortfolio() {
  return usePortfolioState().draft;
}
export function updatePortfolio(update: (current: PortfolioDraft) => PortfolioDraft) {
  set({ ...state, draft: update(state.draft) });
}

/** 서버에 저장한다. courses: 이수 완료 교과(이름·학점), plan: 학업 계획 요약 문장. */
export async function savePortfolio(context: {
  roadmapId: string | null;
  courses: { courseId: string; name: string; credits: number }[];
  planSummary: string;
}) {
  const draft = state.draft;
  const items: ServerItem[] = [
    {
      kind: "plan",
      title: "진로 목표와 학업 계획",
      description: context.planSummary,
      selected: draft.includePlan,
    },
    ...context.courses.map((c) => ({
      kind: "course" as const,
      courseId: c.courseId,
      title: c.name,
      description: `이수 완료 교과 · ${c.credits}학점`,
      selected: draft.selectedCourseIds.includes(c.courseId),
    })),
    ...draft.projects.map((p) => ({
      kind: "project" as const,
      id: p.id,
      title: p.title,
      description: p.description || undefined,
      link: p.link.trim() || undefined,
      selected: p.selected,
    })),
  ];
  const body = {
    title: draft.title.trim(),
    intro: draft.introduction || null,
    purpose: draft.mode,
    items,
    roadmapId: context.roadmapId,
  };
  const saved = draft.id
    ? await api<ServerPortfolio>(`/api/portfolios/${draft.id}`, { method: "PATCH", body })
    : await api<ServerPortfolio>("/api/portfolios", { method: "POST", body });
  set({ status: "ready", draft: { ...fromServer(saved), mode: draft.mode } });
  return saved.id;
}

export function safeProjectUrl(raw: string): string | null {
  if (!raw.trim()) return "";
  try {
    const url = new URL(raw.trim());
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}
export function portfolioError(draft: PortfolioDraft): string | null {
  if (!draft.title.trim()) return "포트폴리오 제목을 입력해 주세요.";
  if (draft.projects.some((project) => safeProjectUrl(project.link) === null))
    return "결과물 링크는 https:// 또는 http://로 시작하는 올바른 주소로 입력해 주세요.";
  return null;
}
