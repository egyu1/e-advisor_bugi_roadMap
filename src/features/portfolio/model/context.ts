"use client";

import { useEffect } from "react";
import { credits, termLabel, useCurrentRoadmap, useJobs } from "@/lib/client/data";
import { loadPortfolio, usePortfolioState } from "./portfolio-store";

/** 포트폴리오 화면에 필요한 서버 데이터: 현재 로드맵의 이수 완료 교과와 다음 학기 계획. */
export function usePortfolioContext() {
  const current = useCurrentRoadmap();
  const portfolio = usePortfolioState();
  const { jobs } = useJobs();
  useEffect(() => {
    loadPortfolio();
  }, []);
  const roadmap = current.roadmap;
  const seen = new Set<string>();
  const completed =
    roadmap?.terms.flatMap((t) =>
      t.todos
        .filter((todo) => todo.type === "course" && todo.status === "done")
        .filter((todo) => !seen.has(todo.courseId!) && !!seen.add(todo.courseId!))
        .map((todo) => ({ courseId: todo.courseId!, name: todo.course?.name ?? todo.courseId!, credits: credits(todo) })),
    ) ?? [];
  const next = roadmap?.terms.find((t) => t.todos.some((todo) => todo.type === "course" && todo.status !== "done"));
  const nextCourses =
    next?.todos.filter((todo) => todo.type === "course" && todo.status !== "done").map((todo) => todo.course?.name ?? "") ?? [];
  const nextPlan = next ? `${termLabel(next.term)} 계획 · ${nextCourses.slice(0, 3).join(" · ")}` : "";
  const jobName = jobs.find((j) => j.id === roadmap?.jobId)?.name ?? roadmap?.jobId ?? "";
  const planSummary = roadmap
    ? [`대표 로드맵 · ${roadmap.title}`, nextPlan || "다음 학기 계획을 로드맵에서 정리해 보세요."].join("\n")
    : "대표 로드맵이 아직 없습니다.";
  return {
    current,
    portfolio,
    roadmap,
    jobName,
    completed,
    nextPlan,
    planSummary,
  };
}
