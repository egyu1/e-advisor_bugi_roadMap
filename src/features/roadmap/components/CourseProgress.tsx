"use client";

import { useState, type FormEvent } from "react";
import { EntryShell } from "@/components/layout/EntryShell";
import { AdvisorShell, Bugi } from "@/components/layout/AdvisorShell";
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  Field,
  Notice,
  Toast,
} from "@/components/ui";
import { useProgress, useTermResults } from "../model/graduation";
import { RoadmapGate } from "./RoadmapGate";
import { MajorProgress } from "./MajorProgress";
import { ROUTES } from "@/constants/routes";
import { roadmapActions, usePrototype } from "../model/prototype-store";
import {
  CATEGORY_LABELS,
  plansFor,
  courseById,
  semesterCredits,
  termLabel,
  STATUS_LABELS,
  type CourseStatus,
} from "../model/prototype-data";
import { RoadmapTabs } from "./RoadmapTabs";

const NEXT_STATUS: Record<CourseStatus, CourseStatus> = {
  planned: "in-progress",
  "in-progress": "completed",
  completed: "planned",
};

export function CourseProgress() {
  return (
    <RoadmapGate>
      <CourseProgressView />
    </RoadmapGate>
  );
}

function CourseProgressView() {
  const state = usePrototype();
  const [term, setTerm] = useState<string | null>(null);
  const semester =
    state.semesters.find((s) => s.id === term) ?? state.semesters[0];
  const [tab, setTab] = useState("courses");
  const [courseId, setCourseId] = useState("");
  const entry =
    semester?.courses.find((c) => c.courseId === courseId) ??
    semester?.courses.find((c) => c.status === "in-progress") ??
    semester?.courses[0];
  const [status, setStatus] = useState<CourseStatus | null>(null);
  const [step, setStep] = useState<"form" | "confirm" | "complete">("form");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const progress = useProgress();
  const result = useTermResults().find((t) => t.term === semester?.id);
  const [pending, setPending] = useState(false);
  const completedCredits = result?.completedCredits ?? 0;
  const courseCount = result?.plannedCourses ?? 0;
  const completedCount = result?.completedCourses ?? 0;
  const percent = progress.requiredCredits
    ? Math.min(
        100,
        Math.round((progress.totalCredits / progress.requiredCredits) * 100),
      )
    : null;
  const label = semester ? termLabel(semester.id) : "선택한 학기";
  function save(event: FormEvent) {
    event.preventDefault();
    if (!semester || !entry) return;
    if (status === "completed" && entry.status !== "completed") {
      setStep("confirm");
      return;
    }
    commit();
  }
  async function commit() {
    if (!semester || !entry) return;
    const newStatus = status ?? entry.status;
    const saved = await saveStatus(entry.courseId, newStatus);
    setStep(saved && newStatus === "completed" ? "complete" : "form");
  }
  async function saveStatus(targetCourseId: string, newStatus: CourseStatus) {
    const todoId = semester?.courses.find((c) => c.courseId === targetCourseId)?.todoId;
    if (!todoId || pending) return false;
    setPending(true);
    const result = await roadmapActions.setStatus(todoId, newStatus);
    setPending(false);
    if (result.ok) {
      setError("");
      setMessage(
        `${courseById(targetCourseId).name} · ${STATUS_LABELS[newStatus]} 상태를 저장했습니다.`,
      );
    } else {
      setMessage("");
      setError(result.error.message);
    }
    return result.ok;
  }
  async function cycleStatus(targetCourseId: string) {
    const target = semester?.courses.find(
      (item) => item.courseId === targetCourseId,
    );
    if (!target) return;
    const nextStatus = NEXT_STATUS[target.status];
    if (await saveStatus(targetCourseId, nextStatus)) {
      setCourseId(targetCourseId);
      setStatus(null);
    }
  }
  async function cyclePlan(todoId: string, current: CourseStatus, title: string) {
    if (pending) return;
    const nextStatus = NEXT_STATUS[current];
    setPending(true);
    const result = await roadmapActions.setStatus(todoId, nextStatus);
    setPending(false);
    setError(result.ok ? "" : result.error.message);
    setMessage(result.ok ? `${title} · ${STATUS_LABELS[nextStatus]} 상태를 저장했습니다.` : "");
  }
  if (step === "confirm" && entry) {
    const course = courseById(entry.courseId);
    return (
      <EntryShell
        section="이수 기록"
        title={course.name}
        description={
          label +
          " · " +
          CATEGORY_LABELS[course.category] +
          " " +
          course.credits +
          "학점"
        }
      >
        <Button onClick={commit} disabled={pending}>
          {pending ? "저장 중…" : "이수 완료로 저장"}
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setStatus(null);
            setStep("form");
          }}
        >
          {STATUS_LABELS[entry.status]} 유지
        </Button>
      </EntryShell>
    );
  }
  if (step === "complete" && semester) {
    const required = progress.requirements.find(
      (r) => r.category === "major_required",
    );
    return (
      <EntryShell
        section="이수 완료"
        title="한 걸음 더 올라왔어요!"
        description={
          <>
            총 이수 {progress.totalCredits} /{" "}
            {progress.requiredCredits ?? "미정"}학점
            {required && (
              <>
                {" "}
                · 전공필수 {required.earned} / {required.requiredCredits}학점
              </>
            )}
            <br />
            이번 학기 {completedCredits} / {semesterCredits(semester)}학점 ·{" "}
            {completedCount} / {courseCount}과목 완료
          </>
        }
      >
        <ButtonLink variant="primary" href={ROUTES.ROADMAP}>
          계획으로 돌아가기
        </ButtonLink>
      </EntryShell>
    );
  }
  return (
    <AdvisorShell
      title="이수 현황"
      description={`${label} 기준 · 입력한 이수 내역으로 달성률을 확인합니다.`}
      season="autumn"
      pose={14}
      actions={<ButtonLink href={ROUTES.ROADMAP}>로드맵으로</ButtonLink>}
    >
      <RoadmapTabs active="progress" />
      <div className="advisor-stats">
        <Card className="advisor-stat">
          <strong className="advisor-stat-number">
            {percent === null ? "미정" : percent + "%"}
          </strong>
          <p className="advisor-caption">
            졸업 달성률 · {progress.totalCredits} /{" "}
            {progress.requiredCredits ?? "미정"}학점
          </p>
          <div className="advisor-climb" aria-hidden="true">
            <div className="advisor-climb-track">
              {Array.from({ length: 34 }, (_, i) => (
                <i
                  key={i}
                  className={
                    percent !== null && i < (percent / 100) * 34
                      ? "is-complete"
                      : ""
                  }
                  style={{
                    transform: `translateY(${25 - 50 * (0.5 - Math.cos((i / 33) * Math.PI) / 2)}px)`,
                  }}
                />
              ))}
            </div>
            <Bugi pose={14} small />
          </div>
        </Card>
        <Card className="advisor-stat">
          <strong className="advisor-stat-number">
            {completedCredits} / {semester ? semesterCredits(semester) : 0}학점
          </strong>
          <p className="advisor-caption">{label} · 이수 / 계획</p>
        </Card>
        <Card className="advisor-stat">
          <strong className="advisor-stat-number">
            {completedCount} / {courseCount}과목
          </strong>
          <p className="advisor-caption">{label} · 완료 / 계획</p>
        </Card>
      </div>
      {error ? (
        <Notice error>{error}</Notice>
      ) : (
        message && (
          <Toast key={message} onDismiss={() => setMessage("")}>
            {message}
          </Toast>
        )
      )}
      <div className="advisor-grid advisor-grid-progress">
        <Card title="이번 학기 이수 내역">
          <div className="advisor-row" role="group" aria-label="이수 내역 종류">
            <button
              className={`advisor-tab advisor-tab-soft ${tab === "courses" ? "is-active" : ""}`}
              onClick={() => setTab("courses")}
              aria-pressed={tab === "courses"}
            >
              교과
            </button>
            <button
              className={`advisor-tab advisor-tab-soft ${tab === "activities" ? "is-active" : ""}`}
              onClick={() => setTab("activities")}
              aria-pressed={tab === "activities"}
            >
              비교과
            </button>
          </div>
          {tab === "courses" && (
            <p className="advisor-caption" id="progress-status-help">
              상태를 누를 때마다 계획 → 수강 중 → 이수 완료 → 계획 순서로
              바뀝니다.
            </p>
          )}
          <div>
            {tab === "courses" ? (
              semester?.courses.length ? (
                semester.courses.map((item) => {
                  const course = courseById(item.courseId);
                  return (
                    <div className="advisor-list-item" key={item.todoId ?? item.courseId}>
                      <strong>{course.name}</strong>
                      <p className="advisor-caption">
                        {course.category} · {course.credits}학점 ·{" "}
                        <button
                          type="button"
                          className="advisor-course-status"
                          aria-label={`${course.name} · 현재 ${STATUS_LABELS[item.status]}, ${STATUS_LABELS[NEXT_STATUS[item.status]]} 상태로 변경`}
                          aria-describedby="progress-status-help"
                          title={`클릭하면 ${STATUS_LABELS[NEXT_STATUS[item.status]]} 상태로 변경합니다`}
                          disabled={pending}
                          onClick={() => cycleStatus(item.courseId)}
                        >
                          <Badge
                            variant={
                              item.status === "completed"
                                ? "completed"
                                : "ongoing"
                            }
                          >
                            {STATUS_LABELS[item.status]}
                          </Badge>
                        </button>
                      </p>
                    </div>
                  );
                })
              ) : (
                <EmptyState>
                  이 학기에는 담은 과목이 없어요. 로드맵에서 과목을 담아 주세요.
                </EmptyState>
              )
            ) : semester && plansFor(semester).length ? (
              plansFor(semester).map((plan) => {
                const current = plan.status ?? "planned";
                return (
                  <div className="advisor-list-item" key={plan.todoId ?? plan.title}>
                    <strong>{plan.title}</strong>
                    <p className="advisor-caption">
                      {plan.todoId ? (
                        <button
                          type="button"
                          className="advisor-course-status"
                          aria-label={`${plan.title} · 현재 ${STATUS_LABELS[current]}, ${STATUS_LABELS[NEXT_STATUS[current]]} 상태로 변경`}
                          disabled={pending}
                          onClick={() => cyclePlan(plan.todoId!, current, plan.title)}
                        >
                          <Badge variant={current === "completed" ? "completed" : "ongoing"}>
                            {STATUS_LABELS[current]}
                          </Badge>
                        </button>
                      ) : (
                        "계획"
                      )}
                      {plan.memo && " · " + plan.memo}
                    </p>
                  </div>
                );
              })
            ) : (
              <EmptyState>아직 등록된 비교과 이수 내역이 없습니다.</EmptyState>
            )}
          </div>
        </Card>
        <form onSubmit={save}>
          <Card title="이수 내역 입력">
            <Field label="학기" htmlFor="progress-term">
              <select
                id="progress-term"
                className="advisor-input"
                value={semester?.id ?? ""}
                onChange={(e) => {
                  setTerm(e.target.value);
                  setStatus(null);
                  setMessage("");
                }}
              >
                {state.semesters.map((s) => (
                  <option key={s.id} value={s.id}>
                    {termLabel(s.id)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="과목" htmlFor="progress-course">
              <select
                id="progress-course"
                className="advisor-input"
                value={entry?.courseId ?? ""}
                onChange={(e) => {
                  setCourseId(e.target.value);
                  setStatus(null);
                  setMessage("");
                }}
                disabled={!semester?.courses.length}
              >
                {!semester?.courses.length && (
                  <option value="">담은 과목이 없습니다</option>
                )}
                {semester?.courses.map((c) => (
                  <option value={c.courseId} key={c.courseId}>
                    {courseById(c.courseId).name} ·{" "}
                    {courseById(c.courseId).credits}학점
                  </option>
                ))}
              </select>
            </Field>
            <Field label="이수 상태" htmlFor="progress-status">
              <select
                id="progress-status"
                className="advisor-input"
                value={status ?? entry?.status ?? "planned"}
                onChange={(e) => setStatus(e.target.value as CourseStatus)}
                disabled={!entry}
              >
                {Object.entries(STATUS_LABELS).map(([key, value]) => (
                  <option key={key} value={key}>
                    {value}
                  </option>
                ))}
              </select>
            </Field>
            <div>
              <Button type="submit" disabled={!entry || pending}>
                {pending ? "저장 중…" : "이수 상태 저장"}
              </Button>
            </div>
            <hr className="advisor-divider" />
            <MajorProgress progress={progress} />
          </Card>
        </form>
      </div>
    </AdvisorShell>
  );
}
