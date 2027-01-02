"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { AdvisorShell } from "@/components/layout/AdvisorShell";
import {
  Accordion,
  Button,
  ButtonLink,
  ConfirmDialog,
  EmptyState,
  Notice,
} from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import {
  usePrototype,
  updatePrototype,
  savePrototype,
} from "../model/prototype-store";
import {
  plansFor,
  courseById,
  semesterCredits,
  termLabel,
  nextTerm,
} from "../model/prototype-data";
import { creditLimits } from "../model/mock-data";
import { GraduationSummary } from "./GraduationSummary";
import { RoadmapTabs } from "./RoadmapTabs";

export function RoadmapPlanner() {
  const params = useSearchParams();
  return <RoadmapPlannerView key={params.toString()} />;
}

function RoadmapPlannerView() {
  const state = usePrototype();
  const params = useSearchParams();
  const [expanded, setExpanded] = useState<string[] | null>(null);
  const openTerms =
    expanded ?? (params.get("term") ? [params.get("term")!] : []);
  const activeTerm = openTerms.at(-1);
  const activeIndex = state.semesters.findIndex((s) => s.id === activeTerm);
  const target = state.semesters.find((s) => s.id === params.get("term"));
  const added =
    expanded === null
      ? target?.courses
          .filter((c) => params.getAll("added").includes(c.courseId))
          .map((c) => courseById(c.courseId).name)
      : undefined;
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  function toggle(id: string) {
    setExpanded(
      openTerms.includes(id)
        ? openTerms.filter((term) => term !== id)
        : [...openTerms, id],
    );
  }
  const [confirmAdd, setConfirmAdd] = useState(false);
  const nextSemester = state.semesters.length
    ? nextTerm(state.semesters[state.semesters.length - 1].id)
    : state.settings.startTerm;

  function addSemester() {
    setConfirmAdd(false);
    if (state.semesters.length >= 16) {
      setError("미리보기에서는 최대 16학기까지 추가할 수 있습니다.");
      return;
    }
    const id = nextSemester;
    updatePrototype((current) => ({
      ...current,
      semesters: [
        ...current.semesters,
        {
          id,
          creditLimit: current.settings.creditLimit,
          courses: [],
          memo: "",
        },
      ],
    }));
    setExpanded([...openTerms, id]);
    setError("");
    setMessage(`${termLabel(id)}를 추가했습니다.`);
  }
  function moveCourse(fromId: string, courseId: string, toId: string) {
    const source = state.semesters.find((s) => s.id === fromId);
    const destination = state.semesters.find((s) => s.id === toId);
    const item = source?.courses.find((c) => c.courseId === courseId);
    if (!destination || !item || fromId === toId) return;
    const course = courseById(courseId);
    if (!course.terms.includes(toId)) {
      setError(
        `${course.name}의 ${termLabel(toId)} 개설 정보를 확인할 수 없습니다. 다른 학기를 선택해 주세요.`,
      );
      return;
    }
    if (
      semesterCredits(destination) + course.credits >
      destination.creditLimit
    ) {
      setError(
        `${termLabel(toId)}의 학점 상한은 ${destination.creditLimit}학점입니다. 이동 후 학점이 상한을 넘습니다.`,
      );
      return;
    }
    updatePrototype((current) => ({
      ...current,
      semesters: current.semesters.map((s) =>
        s.id === fromId
          ? { ...s, courses: s.courses.filter((c) => c.courseId !== courseId) }
          : s.id === toId
            ? { ...s, courses: [...s.courses, item] }
            : s,
      ),
    }));
    setError("");
    setMessage(`${course.name}을 ${termLabel(toId)}로 이동했습니다.`);
  }
  function removeCourse(term: string, id: string) {
    updatePrototype((current) => ({
      ...current,
      semesters: current.semesters.map((s) =>
        s.id === term
          ? { ...s, courses: s.courses.filter((c) => c.courseId !== id) }
          : s,
      ),
    }));
    setError("");
    setMessage(`${courseById(id).name}을 계획에서 삭제했습니다.`);
  }
  function save() {
    if (savePrototype()) {
      setError("");
      setMessage("로드맵을 이 브라우저에 저장했습니다.");
    } else
      setError(
        "저장하지 못했습니다. 브라우저의 저장 공간 설정을 확인해 주세요.",
      );
  }
  return (
    <AdvisorShell
      title="내 진로로드맵"
      description={`${state.settings.job} · ${termLabel(state.settings.startTerm)}부터`}
      season={
        !activeTerm ? "autumn" : activeTerm.endsWith("-2") ? "summer" : "spring"
      }
      pose={
        added?.length ? 5 : activeIndex === 0 ? 2 : activeIndex === 1 ? 0 : 3
      }
      actions={
        <>
          <ButtonLink href={ROUTES.ROADMAP_SHARE}>공유 설정</ButtonLink>
          <Button onClick={save}>저장</Button>
        </>
      }
    >
      <ConfirmDialog
        open={confirmAdd}
        title="다음 학기를 추가할까요?"
        description={`${termLabel(nextSemester)} · 상한 ${state.settings.creditLimit}학점`}
        confirmLabel="학기 추가"
        onConfirm={addSemester}
        onClose={() => setConfirmAdd(false)}
      />
      <RoadmapTabs active="plan" />
      {error ? (
        <Notice error>{error}</Notice>
      ) : message ? (
        <Notice>{message}</Notice>
      ) : target && added?.length ? (
        <Notice>
          {termLabel(target.id)}에 {added.join(", ")}
          {(added.at(-1)!.charCodeAt(added.at(-1)!.length - 1) - 44032) % 28 ===
          0
            ? "를"
            : "을"}{" "}
          담았습니다.
        </Notice>
      ) : null}
      <div className="advisor-grid advisor-grid-roadmap">
        <div className="advisor-stack advisor-stack-tight">
          <div className="advisor-row advisor-between">
            <h2 className="advisor-section-title">학기별 과목 배치</h2>
            <div className="advisor-row">
              <ButtonLink href={ROUTES.ROADMAP_COURSES}>
                과목 검색·추천
              </ButtonLink>
              <Button variant="secondary" onClick={() => setConfirmAdd(true)}>
                + 학기 추가
              </Button>
            </div>
          </div>
          <p className="advisor-caption">
            학기를 펼쳐 과목과 학점을 확인하세요.
          </p>
          {state.semesters.map((semester) => {
            const open = openTerms.includes(semester.id);
            const credits = semesterCredits(semester);
            return (
              <Accordion
                key={semester.id}
                open={open}
                onToggle={() => toggle(semester.id)}
                summary={
                  <span className="advisor-row">
                    <strong>{termLabel(semester.id)}</strong>
                    <span
                      className={`advisor-credit-badge ${credits >= semester.creditLimit ? "is-full" : ""}`}
                    >
                      {credits} / {semester.creditLimit}학점
                      {credits >= semester.creditLimit ? " · 상한 도달" : ""}
                    </span>
                  </span>
                }
              >
                {semester.courses.length ? (
                  <table className="advisor-course-table">
                    <thead>
                      <tr>
                        <th scope="col">과목명</th>
                        <th scope="col">이수구분 · 학점 · 이동</th>
                      </tr>
                    </thead>
                    <tbody>
                      {semester.courses.map((item) => {
                        const course = courseById(item.courseId);
                        return (
                          <tr key={item.courseId}>
                            <td>{course.name}</td>
                            <td>
                              <div className="advisor-course-tools">
                                <span>
                                  {course.category} · {course.credits}학점
                                </span>
                                <select
                                  aria-label={`${course.name} 이동할 학기`}
                                  value={semester.id}
                                  onChange={(e) =>
                                    moveCourse(
                                      semester.id,
                                      item.courseId,
                                      e.target.value,
                                    )
                                  }
                                >
                                  {state.semesters.map((s) => (
                                    <option key={s.id} value={s.id}>
                                      {s.id === semester.id
                                        ? "이동"
                                        : termLabel(s.id)}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  className="advisor-remove"
                                  aria-label={`${course.name} 삭제`}
                                  onClick={() =>
                                    removeCourse(semester.id, item.courseId)
                                  }
                                >
                                  삭제
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                ) : (
                  <div className="mt-3">
                    <EmptyState>
                      아직 담은 과목이 없어요. 과목을 검색해서 학기를 채워
                      보세요.
                    </EmptyState>
                  </div>
                )}
                {plansFor(semester).map((plan) => (
                  <div key={plan.title} className="advisor-inset mt-3">
                    <strong>비교과 · {plan.title}</strong>
                    {plan.memo && (
                      <p className="advisor-caption">{plan.memo}</p>
                    )}
                  </div>
                ))}
                <div className="advisor-row advisor-between mt-3">
                  <ButtonLink
                    className="advisor-button-small"
                    href={`${ROUTES.ROADMAP_COURSES}?term=${semester.id}`}
                  >
                    + 과목 담기
                  </ButtonLink>
                  <label className="advisor-caption">
                    학점 상한{" "}
                    <select
                      className="advisor-input !min-h-8 !w-auto !py-0"
                      aria-label={`${termLabel(semester.id)} 학점 상한`}
                      value={semester.creditLimit}
                      onChange={(e) => {
                        const limit = Number(e.target.value);
                        if (limit < credits) {
                          setError(
                            "이미 담은 과목의 학점보다 상한을 낮출 수 없습니다.",
                          );
                          return;
                        }
                        updatePrototype((current) => ({
                          ...current,
                          semesters: current.semesters.map((s) =>
                            s.id === semester.id
                              ? { ...s, creditLimit: limit }
                              : s,
                          ),
                        }));
                        setError("");
                      }}
                    >
                      {creditLimits.map((limit) => (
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
            <ButtonLink
              className="advisor-button-small"
              href={ROUTES.CAREER_SETUP}
            >
              진로와 학업 조건 변경
            </ButtonLink>
          </div>
        </div>
        <GraduationSummary />
      </div>
    </AdvisorShell>
  );
}
