"use client";

import { useSyncExternalStore } from "react";
import { maxCreditLimit, maxTerms } from "@/mocks/academic.mock";
import {
  archivedCourses,
  COURSES,
  INITIAL_STATE,
  type PreviewState,
} from "./prototype-data";

const baseKey = "bugi-roadmap-prototype-v1";
function storageKey() {
  return sessionStorage.getItem("bugi-active-plan") ?? baseKey;
}

export function selectPrototype(userId?: string) {
  const key = userId ? `${baseKey}:${userId}` : baseKey;
  if (initialized && storageKey() === key) return snapshot !== INITIAL_STATE;
  sessionStorage.setItem("bugi-active-plan", key);
  snapshot = readSavedState();
  initialized = true;
  listeners.forEach((listener) => listener());
  return snapshot !== INITIAL_STATE;
}
const listeners = new Set<() => void>();
let snapshot: PreviewState = INITIAL_STATE;
let initialized = false;

function isPreviewState(value: unknown): value is PreviewState {
  if (!value || typeof value !== "object") return false;
  const v = value as PreviewState;
  return (
    v.version === 1 &&
    typeof v.title === "string" &&
    !!v.settings &&
    typeof v.settings.job === "string" &&
    (v.settings.track === undefined || typeof v.settings.track === "string") &&
    typeof v.settings.major === "string" &&
    /^\d{4}$/.test(v.settings.admissionYear) &&
    /^\d{4}-[12]$/.test(v.settings.startTerm) &&
    Number.isInteger(v.settings.creditLimit) &&
    v.settings.creditLimit >= 0 &&
    v.settings.creditLimit <= maxCreditLimit &&
    !!v.share &&
    ["private", "public"].includes(v.share.visibility) &&
    [v.share.title, v.share.courses, v.share.activities, v.share.memos].every(
      (item) => typeof item === "boolean",
    ) &&
    Array.isArray(v.semesters) &&
    v.semesters.length <= maxTerms &&
    new Set(v.semesters.map((s) => s?.id)).size === v.semesters.length &&
    v.semesters.every(
      (s) =>
        s &&
        /^\d{4}-[12]$/.test(s.id) &&
        Number.isInteger(s.creditLimit) &&
        s.creditLimit >= 0 &&
        s.creditLimit <= maxCreditLimit &&
        (s.activity === undefined || typeof s.activity === "string") &&
        (s.activityPlans === undefined ||
          (Array.isArray(s.activityPlans) &&
            s.activityPlans.every(
              (plan) =>
                plan &&
                (plan.activityId === undefined ||
                  typeof plan.activityId === "string") &&
                typeof plan.title === "string" &&
                typeof plan.memo === "string",
            ))) &&
        typeof s.memo === "string" &&
        Array.isArray(s.courses) &&
        s.courses.every(
          (c) =>
            c &&
            [...COURSES, ...archivedCourses].some(
              (course) => course.id === c.courseId,
            ) &&
            ["planned", "in-progress", "completed"].includes(c.status),
        ),
    ) &&
    new Set(v.semesters.flatMap((s) => s.courses.map((c) => c.courseId)))
      .size === v.semesters.flatMap((s) => s.courses).length
  );
}

// 구 버전에서 한 행으로 묶어 보여 주던 과목도 개별 상태를 보존한다.
const legacyCodes: Record<string, string[]> = {
  "data-structures": ["DS"],
  oop: ["OOP"],
  "digital-logic": ["DL"],
  "general-three": ["WR", "ENG", "SOC"],
  algorithms: ["ALG"],
  database: ["DB"],
  "elective-two": ["LIN", "JAVA"],
  "operating-systems": ["OS"],
  "software-engineering": ["SE"],
  "elective-one": ["CLOUD"],
  networks: ["NET"],
  security: ["SEC"],
  web: ["WEB"],
};
const officialCodes: Record<string, string> = {
  DS: "V020002",
  DB: "V020012",
  ALG: "V020010",
  OS: "V020014",
  SE: "V020013",
  CLOUD: "V024009",
  WEB: "V024003",
};
function readSavedState(): PreviewState {
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem(storageKey()) ?? "null",
    );
    if (
      value &&
      typeof value === "object" &&
      "semesters" in value &&
      Array.isArray(value.semesters)
    ) {
      for (const semester of value.semesters) {
        if (Array.isArray(semester?.courses))
          semester.courses = semester.courses.flatMap(
            (item: { courseId: string }) =>
              (Object.hasOwn(legacyCodes, item.courseId)
                ? legacyCodes[item.courseId]
                : [item.courseId]
              ).map((code) => ({
                ...item,
                courseId: officialCodes[code] ?? code,
              })),
          );
      }
    }
    return isPreviewState(value) ? value : INITIAL_STATE;
  } catch {
    return INITIAL_STATE;
  }
}
function getSnapshot() {
  if (!initialized && typeof window !== "undefined") {
    snapshot = readSavedState();
    initialized = true;
  }
  return snapshot;
}
function onStorage(event: StorageEvent) {
  if (event.key !== storageKey() && event.key !== null) return;
  snapshot = readSavedState();
  listeners.forEach((listener) => listener());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

export function usePrototype() {
  return useSyncExternalStore(subscribe, getSnapshot, () => INITIAL_STATE);
}
export function updatePrototype(
  update: (current: PreviewState) => PreviewState,
) {
  snapshot = update(getSnapshot());
  listeners.forEach((listener) => listener());
}
export function savePrototype(
  update?: (current: PreviewState) => PreviewState,
): boolean {
  try {
    const current = getSnapshot();
    const next = update ? update(current) : current;
    localStorage.setItem(storageKey(), JSON.stringify(next));
    snapshot = next;
    listeners.forEach((listener) => listener());
    return true;
  } catch {
    return false;
  }
}
