"use client";
import { maxTerms } from "../model/roadmap-mock";
import { offeringStatus } from "@/lib/terms";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { AdvisorShell } from "@/components/layout/AdvisorShell";
import {
  Select,
  Accordion,
  Button,
  ButtonLink,
  EmptyState,
  Notice,
  Toast,
} from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import { roadmapActions, usePrototype } from "../model/prototype-store";
import {
  plansFor,
  courseById,
  semesterCredits,
  termLabel,
  nextTerm,
  STATUS_LABELS,
} from "../model/prototype-data";
import { creditLimits } from "../model/mock-data";
import { GraduationSummary } from "./GraduationSummary";
import { RoadmapGate } from "./RoadmapGate";
import { RoadmapTabs } from "./RoadmapTabs";

import { PlannerSteps, particle, type PlannerStep } from "./PlannerSteps";

export function RoadmapPlanner() {
  const params = useSearchParams();
  return (
    <RoadmapGate>
      <RoadmapPlannerView key={params.get("term")} />
    </RoadmapGate>
  );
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
  const [step, setStep] = useState<PlannerStep | null>(null);
  const nextSemester = state.semesters.length
    ? nextTerm(state.semesters[state.semesters.length - 1].id)
    : state.settings.startTerm;

  async function addSemester() {
    setStep(null);
    if (state.semesters.length >= maxTerms) {
      setError(`최대 ${maxTerms}학기까지 추가할 수 있습니다.`);
      return;
    }
    const id = nextSemester;
    const result = await roadmapActions.addTerm(id, state.settings.creditLimit);
    if (!result.ok) {
      setMessage("");
      setError(result.error.message);
      return;
    }
    setExpanded([...openTerms, id]);
    setError("");
    setMessage("");
    setStep({ kind: "added" });
  }
  async function moveCourse(fromId: string, courseId: string, toId: string) {
    const source = state.semesters.find((s) => s.id === fromId);
    const destination = state.semesters.find((s) => s.id === toId);
    const item = source?.courses.find((c) => c.courseId === courseId);
    if (!source || !destination || !item || fromId === toId) {
      setStep(null);
      return;
    }
    const course = courseById(courseId);
    const total = semesterCredits(destination) + course.credits;
    const request = { kind: "move" as const, from: fromId, courseId };
    if (
      course.offerings.length &&
      offeringStatus(course.offerings, toId) === "none"
    ) {
      setStep({
        ...request,
        issue: {
          section: "미개설",
          title: "이 학기에는 열리지 않아요",
          description: `${course.name} · ${termLabel(toId)}에는 개설되지 않아요.`,
        },
      });
      return;
    }
    if (total > destination.creditLimit) {
      setStep({
        ...request,
        issue: {
          section: "학점 상한",
          title: `${total - destination.creditLimit}학점이 초과돼요`,
          description: `이동하면 ${total} / ${destination.creditLimit}학점이에요.\n다른 학기를 선택하거나 기존 과목을 빼 주세요.`,
        },
      });
      return;
    }
    const result = item.todoId
      ? await roadmapActions.moveTodo(item.todoId, toId)
      : null;
    if (!result?.ok) {
      const e = result?.error;
      setStep({
        ...request,
        issue: {
          section:
            e?.code === "course_not_offered"
              ? "미개설"
              : e?.code === "credit_limit_exceeded"
                ? "학점 상한"
                : e?.code === "conflict"
                  ? "중복"
                  : "이동 실패",
          title:
            e?.code === "course_not_offered"
              ? "이 학기에는 열리지 않아요"
              : e?.code === "conflict"
                ? "이미 그 학기에 담긴 과목이에요"
                : "과목을 옮기지 못했어요",
          description: e?.message ?? "잠시 후 다시 시도해 주세요.",
        },
      });
      return;
    }
    setError("");
    setMessage("");
    setExpanded([...new Set([...openTerms, toId])]);
    setStep({
      kind: "moved",
      title: `${course.name}${particle(course.name)} 옮겼어요`,
      description: `${termLabel(fromId)}　${semesterCredits(source)} → ${semesterCredits(source) - course.credits}학점\n${termLabel(toId)}　${semesterCredits(destination)} → ${total}학점`,
    });
  }
  async function removeCourse(term: string, id: string) {
    const todoId = state.semesters
      .find((s) => s.id === term)
      ?.courses.find((c) => c.courseId === id)?.todoId;
    if (!todoId) return;
    const result = await roadmapActions.deleteTodo(todoId);
    if (!result.ok) {
      setMessage("");
      setError(result.error.message);
      return;
    }
    setError("");
    setMessage(`${courseById(id).name}을 계획에서 삭제했습니다.`);
  }
  // 바꿀 때마다 서버에 바로 저장하므로 저장 버튼은 저장 완료를 알려 준다.
  function save() {
    setError("");
    setMessage("");
    setStep({ kind: "saved" });
  }
  if (step)
    return (
      <PlannerSteps
        step={step}
        semesters={state.semesters}
        next={nextSemester}
        limit={state.settings.creditLimit}
        change={setStep}
        add={addSemester}
        move={moveCourse}
        save={save}
      />
    );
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
      <RoadmapTabs active="plan" />
      {error ? (
        <Notice error>{error}</Notice>
      ) : message ? (
        <Toast key={message} onDismiss={() => setMessage("")}>
          {message}
        </Toast>
      ) : target && added?.length ? (
        <Toast
          onDismiss={() => {
            const url = new URL(window.location.href);
            url.searchParams.delete("added");
            window.history.replaceState(null, "", url);
          }}
        >
          {termLabel(target.id)}에 {added.join(", ")}
          {particle(added.join(", "))} 담았습니다.
        </Toast>
      ) : null}
      <div className="advisor-grid advisor-grid-roadmap">
        <div className="advisor-stack advisor-stack-tight">
          <div className="advisor-row advisor-between">
            <h2 className="advisor-section-title">학기별 과목 배치</h2>
            <div className="advisor-row">
              <ButtonLink href={ROUTES.ROADMAP_COURSES}>
                과목 검색·추천
              </ButtonLink>
              <Button
                variant="secondary"
                onClick={() => setStep({ kind: "add" })}
              >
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
                        <th scope="col">이수구분</th>
                        <th scope="col">학점</th>
                        <th scope="col">관리</th>
                      </tr>
                    </thead>
                    <tbody>
                      {semester.courses.map((item) => {
                        const course = courseById(item.courseId);
                        return (
                          <tr key={item.courseId}>
                            <td>
                              {course.name}
                              {item.status !== "planned" &&
                                ` · ${STATUS_LABELS[item.status]}`}
                            </td>
                            <td>
                              <span
                                className="advisor-course-type"
                                data-required={course.category === "전필"}
                              >
                                {course.category}
                              </span>
                            </td>
                            <td>{course.credits}학점</td>
                            <td>
                              <div className="advisor-course-tools">
                                <Button
                                  variant="secondary"
                                  className="advisor-button-small"
                                  aria-label={`${course.name} 이동`}
                                  onClick={() =>
                                    setStep({
                                      kind: "move",
                                      from: semester.id,
                                      courseId: item.courseId,
                                    })
                                  }
                                >
                                  이동
                                </Button>
                                <Button
                                  variant="secondary"
                                  className="advisor-button-small advisor-remove"
                                  aria-label={`${course.name} 삭제`}
                                  onClick={() =>
                                    removeCourse(semester.id, item.courseId)
                                  }
                                >
                                  삭제
                                </Button>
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
                  <div key={plan.todoId ?? plan.title} className="advisor-inset mt-3">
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
                    <Select
                      className="!min-h-8 !w-auto !py-0"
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
                        void roadmapActions
                          .setTermLimit(semester.id, limit)
                          .then((result) =>
                            setError(result.ok ? "" : result.error.message),
                          );
                      }}
                    >
                      {[...new Set([...creditLimits, semester.creditLimit])]
                        .sort((a, b) => a - b)
                        .map((limit) => (
                        <option value={limit} key={limit}>
                          {limit}학점
                        </option>
                      ))}
                    </Select>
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
