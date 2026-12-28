"use client";

import { useSyncExternalStore } from "react";
import type { PortfolioPreviewMode } from "@/types/domain";
import { COURSES } from "@/features/roadmap/model/prototype-data";

export interface PortfolioProject {
  id: string;
  title: string;
  description: string;
  link: string;
  selected: boolean;
}
export interface PortfolioDraft {
  version: 1;
  title: string;
  introduction: string;
  mode: PortfolioPreviewMode;
  includePlan: boolean;
  selectedCourseIds: string[];
  projects: PortfolioProject[];
}
const INITIAL_DRAFT: PortfolioDraft = {
  version: 1,
  title: "백엔드 개발 포트폴리오",
  introduction: "자료구조와 객체지향을 학습하고 API를 구현했습니다.",
  mode: "counseling",
  includePlan: true,
  selectedCourseIds: ["data-structures", "oop"],
  projects: [
    {
      id: "course-api",
      title: "학과 과제 관리 API · 개인 프로젝트",
      description: "과제 등록과 목록 조회 API를 구현했습니다.",
      link: "",
      selected: true,
    },
  ],
};
const KEY = "bugi-portfolio-prototype-v1";
const listeners = new Set<() => void>();
let snapshot = INITIAL_DRAFT;
let initialized = false;

function isDraft(value: unknown): value is PortfolioDraft {
  if (!value || typeof value !== "object") return false;
  const draft = value as PortfolioDraft;
  return (
    draft.version === 1 &&
    typeof draft.title === "string" &&
    typeof draft.introduction === "string" &&
    ["counseling", "career"].includes(draft.mode) &&
    typeof draft.includePlan === "boolean" &&
    Array.isArray(draft.selectedCourseIds) &&
    draft.selectedCourseIds.every((id) =>
      COURSES.some((course) => course.id === id),
    ) &&
    Array.isArray(draft.projects) &&
    draft.projects.length <= 20 &&
    new Set(draft.projects.map((project) => project?.id)).size ===
      draft.projects.length &&
    draft.projects.every(
      (project) =>
        project &&
        typeof project.id === "string" &&
        typeof project.title === "string" &&
        typeof project.description === "string" &&
        typeof project.link === "string" &&
        typeof project.selected === "boolean",
    )
  );
}
function readSavedDraft() {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return isDraft(value) ? value : INITIAL_DRAFT;
  } catch {
    return INITIAL_DRAFT;
  }
}
function getSnapshot() {
  if (!initialized && typeof window !== "undefined") {
    snapshot = readSavedDraft();
    initialized = true;
  }
  return snapshot;
}
function onStorage(event: StorageEvent) {
  if (event.key !== KEY && event.key !== null) return;
  snapshot = readSavedDraft();
  listeners.forEach((listener) => listener());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) window.removeEventListener("storage", onStorage);
  };
}
export function usePortfolio() {
  return useSyncExternalStore(subscribe, getSnapshot, () => INITIAL_DRAFT);
}
export function updatePortfolio(
  update: (current: PortfolioDraft) => PortfolioDraft,
) {
  snapshot = update(getSnapshot());
  listeners.forEach((listener) => listener());
}
export function savePortfolio() {
  try {
    localStorage.setItem(KEY, JSON.stringify(getSnapshot()));
    return true;
  } catch {
    return false;
  }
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
