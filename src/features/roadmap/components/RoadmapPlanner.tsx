"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { AdvisorShell } from "@/components/layout/AdvisorShell";
import { ApiErrorNotice, ApiGate } from "@/components/layout/ApiState";
import { Accordion, Button, ButtonLink, ConfirmDialog, EmptyState, Notice } from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import { api, toApiError, type ApiError } from "@/lib/client/api";
import {
  credits,
  nextTerm,
  termCredits,
  termLabel,
  todoName,
  useCurrentRoadmap,
  useJobs,
  STATUS_LABELS,
  type RoadmapDetail,
  type Todo,
} from "@/lib/client/data";
import { creditLimits } from "../model/mock-data";
import { GraduationSummary } from "./GraduationSummary";
import { RoadmapTabs } from "./RoadmapTabs";

export function RoadmapPlanner() {
  const current = useCurrentRoadmap();
  const { jobs } = useJobs();
  const roadmap = current.roadmap;
  const job = jobs.find((j) => j.id === roadmap?.jobId);
  return (
    <AdvisorShell
      title="내 진로로드맵"
      description={
        roadmap ? `${job?.name ?? roadmap.jobId} · ${termLabel(roadmap.terms[0]?.term ?? "")}부터` : "학기별 계획"
      }
      actions={roadmap && <ButtonLink href={ROUTES.ROADMAP_SHARE}>공유 설정</ButtonLink>}
    >
      <RoadmapTabs active="plan" />
      <ApiGate
        loading={current.loading && !roadmap}
        error={current.error}
        onRetry={current.reload}
        title="학기별 계획을 불러오고 있어요"
      >
        {current.empty ? (
          <EmptyState>
            아직 만든 로드맵이 없어요.{" "}
            <a className="advisor-text-link" href={ROUTES.CAREER_SETUP}>
              진로와 학업 조건
            </a>
            에서 새 계획을 만들어 보세요.
          </EmptyState>
        ) : (
          roadmap && <Planner roadmap={roadmap} reload={current.reload} />
        )}
      </ApiGate>
    </AdvisorShell>
  );
}

function Planner({ roadmap, reload }: { roadmap: RoadmapDetail; reload: () => void }) {
  const params = useSearchParams();
  const [expanded, setExpanded] = useState<string[] | null>(null);
  const openTerms = expanded ?? (params.get("term") ? [params.get("term")!] : []);
  const [message, setMessage] = useState("");
  const [error, setError] = useState<ApiError | string | null>(null);
  const [pending, setPending] = useState(false);
  const [confirmAdd, setConfirmAdd] = useState(false);
  const last = roadmap.terms[roadmap.terms.length - 1];
  const nextSemester = last ? nextTerm(last.term) : "2027-1";
  const defaultLimit = last?.creditLimit ?? 18;

  function toggle(id: string) {
    setExpanded(openTerms.includes(id) ? openTerms.filter((t) => t !== id) : [...openTerms, id]);
  }
  async function run(action: () => Promise<unknown>, done: string) {
    setPending(true);
    setError(null);
    setMessage("");
    try {
      await action();
      setMessage(done);
      reload();
    } catch (e) {
      setError(toApiError(e));
    } finally {
      setPending(false);
    }
  }
  function addSemester() {
    setConfirmAdd(false);
    setExpanded([...openTerms, nextSemester]);
    run(
      () => api(`/api/roadmaps/${roadmap.id}`, { method: "PATCH", body: { term: nextSemester, creditLimit: defaultLimit } }),
      `${termLabel(nextSemester)}를 추가했습니다.`,
    );
  }
  function moveTodo(todo: Todo, to: string) {
    if (to === todo.term) return;
    run(
      () => api(`/api/todos/${todo.id}`, { method: "PATCH", body: { term: to } }),
      `${todoName(todo)}을 ${termLabel(to)}로 이동했습니다.`,
    );
  }
  function removeTodo(todo: Todo) {
    run(() => api(`/api/todos/${todo.id}`, { method: "DELETE" }), `${todoName(todo)}을 계획에서 삭제했습니다.`);
  }
  function changeLimit(term: string, limit: number) {
    run(
      () => api(`/api/roadmaps/${roadmap.id}`, { method: "PATCH", body: { term, creditLimit: limit } }),
      `${termLabel(term)} 학점 상한을 ${limit}학점으로 바꿨습니다.`,
    );
  }

  return (
    <>
      <ConfirmDialog
        open={confirmAdd}
        title="다음 학기를 추가할까요?"
        description={`${termLabel(nextSemester)} · 상한 ${defaultLimit}학점`}
        confirmLabel="학기 추가"
        onConfirm={addSemester}
        onClose={() => setConfirmAdd(false)}
      />
      {typeof error === "string" ? (
        <Notice error>{error}</Notice>
      ) : error ? (
        <ApiErrorNotice error={error} />
      ) : message ? (
        <Notice>{message}</Notice>
      ) : params.get("added") === "1" ? (
        <Notice>선택한 항목을 학기 계획에 담았습니다.</Notice>
      ) : null}
      <div className="advisor-grid advisor-grid-roadmap">
        <div className="advisor-stack advisor-stack-tight">
          <div className="advisor-row advisor-between">
            <h2 className="advisor-section-title">{roadmap.title}</h2>
            <div className="advisor-row">
              <ButtonLink href={ROUTES.ROADMAP_COURSES}>과목 검색·추천</ButtonLink>
              <Button variant="secondary" onClick={() => setConfirmAdd(true)} disabled={pending}>
                + 학기 추가
              </Button>
            </div>
          </div>
          <p className="advisor-caption">학기를 펼쳐 과목과 학점을 확인하세요. 변경 사항은 바로 저장됩니다.</p>
          {roadmap.terms.map((semester) => {
            const open = openTerms.includes(semester.term);
            const total = termCredits(semester);
            const courses = semester.todos.filter((t) => t.type === "course");
            const others = semester.todos.filter((t) => t.type !== "course");
            return (
              <Accordion
                key={semester.term}
                open={open}
                onToggle={() => toggle(semester.term)}
                summary={
                  <span className="advisor-row">
                    <strong>{termLabel(semester.term)}</strong>
                    <span className={`advisor-credit-badge ${total >= semester.creditLimit ? "is-full" : ""}`}>
                      {total} / {semester.creditLimit}학점
                      {total >= semester.creditLimit ? " · 상한 도달" : ""}
                    </span>
                  </span>
                }
              >
                {semester.todos.length ? (
                  <table className="advisor-course-table">
                    <thead>
                      <tr>
                        <th scope="col">항목</th>
                        <th scope="col">구분 · 학점 · 이동</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...courses, ...others].map((todo) => (
                        <tr key={todo.id}>
                          <td>
                            {todoName(todo)}
                            {todo.status !== "planned" && (
                              <span className="advisor-caption"> · {STATUS_LABELS[todo.status]}</span>
                            )}
                          </td>
                          <td>
                            <div className="advisor-course-tools">
                              <span>
                                {todo.type === "course"
                                  ? `${todo.courseId} · ${credits(todo)}학점`
                                  : todo.type === "extracurricular"
                                    ? "비교과"
                                    : "직접 입력"}
                              </span>
                              <select
                                aria-label={`${todoName(todo)} 이동할 학기`}
                                value={semester.term}
                                disabled={pending}
                                onChange={(e) => moveTodo(todo, e.target.value)}
                              >
                                {roadmap.terms.map((s) => (
                                  <option key={s.term} value={s.term}>
                                    {s.term === semester.term ? "이동" : termLabel(s.term)}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                className="advisor-remove"
                                aria-label={`${todoName(todo)} 삭제`}
                                disabled={pending}
                                onClick={() => removeTodo(todo)}
                              >
                                삭제
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div className="mt-3">
                    <EmptyState>아직 담은 과목이 없어요. 과목을 검색해서 학기를 채워 보세요.</EmptyState>
                  </div>
                )}
                <div className="advisor-row advisor-between mt-3">
                  <div className="advisor-row">
                    <ButtonLink className="advisor-button-small" href={`${ROUTES.ROADMAP_COURSES}?term=${semester.term}`}>
                      + 과목 담기
                    </ButtonLink>
                    <ButtonLink
                      className="advisor-button-small"
                      href={`${ROUTES.ROADMAP_ACTIVITIES}?term=${semester.term}`}
                    >
                      + 비교과 담기
                    </ButtonLink>
                  </div>
                  <label className="advisor-caption">
                    학점 상한{" "}
                    <select
                      className="advisor-input !min-h-8 !w-auto !py-0"
                      aria-label={`${termLabel(semester.term)} 학점 상한`}
                      value={semester.creditLimit}
                      disabled={pending}
                      onChange={(e) => {
                        const limit = Number(e.target.value);
                        if (limit < total) {
                          setMessage("");
                          setError("이미 담은 과목의 학점보다 상한을 낮출 수 없습니다.");
                          return;
                        }
                        changeLimit(semester.term, limit);
                      }}
                    >
                      {[...new Set([semester.creditLimit, ...creditLimits])]
                        .sort((a, b) => a - b)
                        .map((limit) => (
                          <option value={limit} key={limit}>
                            {limit}학점
                          </option>
                        ))}
                    </select>
                  </label>
                </div>
              </Accordion>
            );
          })}
          <div className="advisor-row">
            <ButtonLink className="advisor-button-small" href={ROUTES.CAREER_SETUP}>
              새 로드맵 만들기
            </ButtonLink>
          </div>
        </div>
        <GraduationSummary roadmapId={roadmap.id} />
      </div>
    </>
  );
}
