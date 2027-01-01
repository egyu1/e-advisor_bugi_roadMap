"use client";
import { useSyncExternalStore } from "react";
import { samplePortfolio, terms, type Activity } from "./portfolio-mock";
const key = "bugi-portfolio-activities-v1";
const listeners = new Set<() => void>();
let snapshot = samplePortfolio.items;
let previous: string | null = null;
function read() {
  try {
    const raw = localStorage.getItem(key);
    if (raw !== previous) {
      const data = raw ? JSON.parse(raw) : samplePortfolio.items;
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
  return useSyncExternalStore(subscribe, read, () => samplePortfolio.items);
}
export function persist(items: Activity[]) {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    return false;
  }
  listeners.forEach((fn) => fn());
  return true;
}
