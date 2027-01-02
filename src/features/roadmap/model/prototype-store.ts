"use client";

import { useSyncExternalStore } from "react";
import { COURSES, INITIAL_STATE, type PreviewState } from "./prototype-data";

const STORAGE_KEY = "bugi-roadmap-prototype-v1";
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
    typeof v.settings.major === "string" &&
    /^\d{4}$/.test(v.settings.admissionYear) &&
    /^\d{4}-[12]$/.test(v.settings.startTerm) &&
    Number.isInteger(v.settings.creditLimit) &&
    v.settings.creditLimit >= 1 &&
    v.settings.creditLimit <= 30 &&
    !!v.share &&
    ["private", "public"].includes(v.share.visibility) &&
    [v.share.title, v.share.courses, v.share.activities, v.share.memos].every(
      (item) => typeof item === "boolean",
    ) &&
    Array.isArray(v.semesters) &&
    v.semesters.length <= 30 &&
    new Set(v.semesters.map((s) => s?.id)).size === v.semesters.length &&
    v.semesters.every(
      (s) =>
        s &&
        /^\d{4}-[12]$/.test(s.id) &&
        Number.isInteger(s.creditLimit) &&
        s.creditLimit >= 1 &&
        s.creditLimit <= 30 &&
        (s.activity === undefined || typeof s.activity === "string") &&
        (s.activityPlans === undefined ||
          (Array.isArray(s.activityPlans) &&
            s.activityPlans.every(
              (plan) =>
                plan &&
                typeof plan.title === "string" &&
                typeof plan.memo === "string",
            ))) &&
        typeof s.memo === "string" &&
        Array.isArray(s.courses) &&
        s.courses.every(
          (c) =>
            c &&
            COURSES.some((course) => course.id === c.courseId) &&
            ["planned", "in-progress", "completed"].includes(c.status),
        ),
    ) &&
    new Set(v.semesters.flatMap((s) => s.courses.map((c) => c.courseId)))
      .size === v.semesters.flatMap((s) => s.courses).length
  );
}

function readSavedState(): PreviewState {
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem(STORAGE_KEY) ?? "null",
    );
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
  if (event.key !== STORAGE_KEY && event.key !== null) return;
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
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    snapshot = next;
    listeners.forEach((listener) => listener());
    return true;
  } catch {
    return false;
  }
}
