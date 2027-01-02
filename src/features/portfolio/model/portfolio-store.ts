"use client";
import { useSyncExternalStore } from "react";
import {
  initialSnapshot,
  samplePortfolio,
  terms,
} from "@/mocks/portfolio.mock";
import { type Activity } from "@/features/portfolio/model/activity";
import {
  joinActivities,
  splitPortfolio,
  type PortfolioSnapshot,
} from "./portfolio-api";
const initialItems = joinActivities(initialSnapshot);
const key = "bugi-portfolio-activities-v1";
const listeners = new Set<() => void>();
let snapshot = initialItems;
let previous: string | null = null;
function read() {
  try {
    const raw = localStorage.getItem(key);
    if (raw !== previous) {
      // 이전 목업 배열은 그대로 읽고 다음 저장 시 새 형식으로 변환한다.
      const saved: PortfolioSnapshot | Activity[] | null = raw
        ? JSON.parse(raw)
        : null;
      const data = !saved
        ? initialItems
        : Array.isArray(saved)
          ? saved
          : joinActivities(saved);
      if (
        Array.isArray(data) &&
        data.every(
          (x) =>
            x &&
            typeof x.title === "string" &&
            typeof x.date === "string" &&
            terms.some((t) => t.id === x.term),
        )
      )
        snapshot = data;
      previous = raw;
    }
  } catch {
    /* Storage may be disabled. Keep the current browser snapshot. */
  }
  return snapshot;
}
function subscribe(fn: () => void) {
  listeners.add(fn);
  window.addEventListener("storage", fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", fn);
  };
}
export function useActivities() {
  return useSyncExternalStore(subscribe, read, () => initialItems);
}
export function persist(items: Activity[]) {
  try {
    localStorage.setItem(
      key,
      JSON.stringify(splitPortfolio(samplePortfolio, items)),
    );
  } catch {
    return false;
  }
  listeners.forEach((fn) => fn());
  return true;
}
