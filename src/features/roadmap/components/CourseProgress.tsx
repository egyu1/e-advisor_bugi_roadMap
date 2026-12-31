"use client";

import { useState, type FormEvent } from "react";
import { AdvisorShell, Bugi } from "@/components/layout/AdvisorShell";
import { ApiErrorNotice, ApiGate } from "@/components/layout/ApiState";
import { Badge, Button, ButtonLink, Card, EmptyState, Field, Notice } from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import { TRACK_OPTIONS } from "@/features/roadmap/model/mock-data";
import { api, toApiError, useApi, type ApiError } from "@/lib/client/api";
import {
  CATEGORY_LABELS,
  credits,
  STATUS_LABELS,
  termCredits,
  termLabel,
  todoName,
  useCurrentRoadmap,
  useMe,
  type Progress,
  type RoadmapDetail,
  type TodoStatus,
} from "@/lib/client/data";
import { MajorProgress } from "./MajorProgress";
import { RoadmapTabs } from "./RoadmapTabs";

const CREDIT_CATEGORIES = ["major_required", "major_elective", "general", "other"] as const;

export function CourseProgress() {
  const current = useCurrentRoadmap();
  return (
    <AdvisorShell
      title="이수 현황"
      description="입력한 이수 내역으로 달성률을 확인합니다."
      actions={<ButtonLink href={ROUTES.ROADMAP}>로드맵으로</ButtonLink>}
    >
      <RoadmapTabs active="progress" />
      <ApiGate loading={current.loading && !current.roadmap} error={current.error} onRetry={current.reload}>
        {current.empty ? (
          <EmptyState>
            먼저 <a className="advisor-text-link" href={ROUTES.CAREER_SETUP}>로드맵을 만들어</a> 주세요.
          </EmptyState>
        ) : (
          current.roadmap && <ProgressView roadmap={current.roadmap} reload={current.reload} />
        )}
      </ApiGate>
    </AdvisorShell>
  );
}

function ProgressView({ roadmap, reload }: { roadmap: RoadmapDetail; reload: () => void }) {
  const progressApi = useApi<Progress>(`/api/roadmaps/${roadmap.id}/progress`);
  const progress = progressApi.data;
  const [term, setTerm] = useState<string | null>(null);
  const semester = roadmap.terms.find((s) => s.term === term) ?? roadmap.terms[0];
  const [tab, setTab] = useState("courses");
  const [todoId, setTodoId] = useState("");
  const items = semester?.todos.filter((t) => (tab === "courses" ? t.type === "course" : t.type !== "course")) ?? [];
  const entry =
    items.find((t) => t.id === todoId) ?? items.find((t) => t.status === "in_progress") ?? items[0];
  const [status, setStatus] = useState<TodoStatus | null>(null);
  const [category, setCategory] = useState<string>("major_elective");
  const myTracks = useMe().data?.profile?.trackIds ?? [];
  const [creditTrack, setCreditTrack] = useState<string>("");
  // 전공 학점은 내 트랙 중 하나에 인정해야 트랙별 졸업요건에 반영된다.
  const isMajor = category === "major_required" || category === "major_elective";
  const track = isMajor ? (myTracks.includes(creditTrack) ? creditTrack : (myTracks[0] ?? "")) : "";
  const [message, setMessage] = useState("");
  const [error, setError] = useState<ApiError | null>(null);
  const [pending, setPending] = useState(false);
  const courses = semester?.todos.filter((t) => t.type === "course") ?? [];
  const completed = courses.filter((t) => t.status === "done");
  const completedCredits = completed.reduce((sum, t) => sum + credits(t), 0);
  const percent =
    progress?.requiredCredits
      ? Math.min(100, Math.round((Number(progress.totalCredits) / Number(progress.requiredCredits)) * 100))
      : null;
  const label = semester ? termLabel(semester.term) : "선택한 학기";
  const newStatus = status ?? entry?.status ?? "planned";

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!entry) return;
    setPending(true);
    setError(null);
    setMessage("");
    try {
      await api(`/api/todos/${entry.id}/status`, {
        method: "PATCH",
        body: {
          status: newStatus,
          // 과목 자료에 이수구분이 아직 없어서, 완료 처리할 때 학생이 고른 이수구분을 함께 보낸다.
          ...(entry.type === "course" && newStatus === "done"
            ? { creditCategory: category, ...(track ? { creditTrack: track } : {}) }
            : {}),
        },
      });
      setMessage(`${todoName(entry)} · ${STATUS_LABELS[newStatus]} 상태를 저장했습니다.`);
      setStatus(null);
      reload();
      progressApi.reload();
    } catch (e) {
      setError(toApiError(e));
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <div className="advisor-stats">
        <Card className="advisor-stat">
          <strong className="advisor-stat-number">{percent === null ? "미정" : percent + "%"}</strong>
          <p className="advisor-caption">
            졸업 달성률 · {progress?.totalCredits ?? 0} / {progress?.requiredCredits ?? "미정"}학점
          </p>
          <div className="advisor-climb" aria-hidden="true">
            <div className="advisor-climb-track">
              {Array.from({ length: 34 }, (_, i) => (
                <i
                  key={i}
                  className={percent !== null && i < (percent / 100) * 34 ? "is-complete" : ""}
                  style={{ transform: `translateY(${25 - 50 * (0.5 - Math.cos((i / 33) * Math.PI) / 2)}px)` }}
                />
              ))}
            </div>
            <Bugi pose={14} small />
          </div>
        </Card>
        <Card className="advisor-stat">
          <strong className="advisor-stat-number">
            {completedCredits} / {semester ? termCredits(semester) : 0}학점
          </strong>
          <p className="advisor-caption">{label} · 이수 / 계획</p>
        </Card>
        <Card className="advisor-stat">
          <strong className="advisor-stat-number">
            {completed.length} / {courses.length}과목
          </strong>
          <p className="advisor-caption">{label} · 완료 / 계획</p>
        </Card>
      </div>
      {error ? <ApiErrorNotice error={error} /> : message && <Notice>{message}</Notice>}
      <div className="advisor-grid advisor-grid-progress">
        <Card title="이번 학기 이수 내역">
          <div className="advisor-row" role="group" aria-label="이수 내역 종류">
            {(["courses", "activities"] as const).map((value) => (
              <button
                key={value}
                className={`advisor-tab advisor-tab-soft ${tab === value ? "is-active" : ""}`}
                onClick={() => {
                  setTab(value);
                  setTodoId("");
                  setStatus(null);
                }}
                aria-pressed={tab === value}
              >
                {value === "courses" ? "교과" : "비교과·기타"}
              </button>
            ))}
          </div>
          <div>
            {items.length ? (
              items.map((todo) => (
                <div className="advisor-list-item" key={todo.id}>
                  <strong>{todoName(todo)}</strong>
                  <p className="advisor-caption">
                    {todo.type === "course" ? `${credits(todo)}학점 · ` : ""}
                    {todo.status === "planned" ? (
                      STATUS_LABELS[todo.status]
                    ) : (
                      <Badge variant={todo.status === "done" ? "completed" : "ongoing"}>{STATUS_LABELS[todo.status]}</Badge>
                    )}
                  </p>
                </div>
              ))
            ) : (
              <EmptyState>
                {tab === "courses"
                  ? "이 학기에는 담은 과목이 없어요. 로드맵에서 과목을 담아 주세요."
                  : "이 학기에 담은 비교과 활동이 없습니다."}
              </EmptyState>
            )}
          </div>
        </Card>
        <form onSubmit={save}>
          <Card title="이수 내역 입력">
            <Field label="학기" htmlFor="progress-term">
              <select
                id="progress-term"
                className="advisor-input"
                value={semester?.term ?? ""}
                onChange={(e) => {
                  setTerm(e.target.value);
                  setTodoId("");
                  setStatus(null);
                  setMessage("");
                }}
              >
                {roadmap.terms.map((s) => (
                  <option key={s.term} value={s.term}>
                    {termLabel(s.term)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={tab === "courses" ? "과목" : "활동"} htmlFor="progress-course">
              <select
                id="progress-course"
                className="advisor-input"
                value={entry?.id ?? ""}
                onChange={(e) => {
                  setTodoId(e.target.value);
                  setStatus(null);
                  setMessage("");
                }}
                disabled={!items.length}
              >
                {!items.length && <option value="">담은 항목이 없습니다</option>}
                {items.map((t) => (
                  <option value={t.id} key={t.id}>
                    {todoName(t)}
                    {t.type === "course" ? ` · ${credits(t)}학점` : ""}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="이수 상태" htmlFor="progress-status">
              <select
                id="progress-status"
                className="advisor-input"
                value={newStatus}
                onChange={(e) => setStatus(e.target.value as TodoStatus)}
                disabled={!entry}
              >
                {Object.entries(STATUS_LABELS).map(([key, value]) => (
                  <option key={key} value={key}>
                    {value}
                  </option>
                ))}
              </select>
            </Field>
            {entry?.type === "course" && newStatus === "done" && entry.status !== "done" && (
              <Field label="인정받을 이수구분" htmlFor="progress-category">
                <select
                  id="progress-category"
                  className="advisor-input"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {CREDIT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {CATEGORY_LABELS[c]}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            {entry?.type === "course" && newStatus === "done" && entry.status !== "done" && isMajor && (
              myTracks.length ? (
                <Field label="인정받을 트랙" htmlFor="progress-track">
                  <select
                    id="progress-track"
                    className="advisor-input"
                    value={track}
                    onChange={(e) => setCreditTrack(e.target.value)}
                  >
                    {myTracks.map((id) => (
                      <option key={id} value={id}>
                        {TRACK_OPTIONS.find((t) => t.id === id)?.name ?? id}
                      </option>
                    ))}
                  </select>
                </Field>
              ) : (
                <p className="advisor-caption">
                  내 트랙이 저장되어 있지 않아 트랙별 전공 학점에는 반영되지 않아요.{" "}
                  <a className="advisor-text-link" href={ROUTES.PROFILE}>
                    내 정보에서 트랙 저장하기
                  </a>
                </p>
              )
            )}
            <div>
              <Button type="submit" disabled={!entry || pending}>
                {pending ? "저장 중…" : "이수 상태 저장"}
              </Button>
            </div>
            <hr className="advisor-divider" />
            {progressApi.error ? (
              <ApiErrorNotice error={progressApi.error} onRetry={progressApi.reload} />
            ) : (
              progress && <MajorProgress progress={progress} />
            )}
          </Card>
        </form>
      </div>
    </>
  );
}
