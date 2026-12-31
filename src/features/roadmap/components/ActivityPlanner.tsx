"use client";

import { useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AdvisorShell } from "@/components/layout/AdvisorShell";
import { ApiErrorNotice, ApiGate } from "@/components/layout/ApiState";
import { Button, ButtonLink, Card, Checkbox, EmptyState, Field, Notice, Select } from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import { api, toApiError, useApi, type ApiError } from "@/lib/client/api";
import { termLabel, todoName, useCurrentRoadmap, useJobs, type RoadmapDetail } from "@/lib/client/data";
import { RoadmapTabs } from "./RoadmapTabs";

type Activity = {
  id: string;
  title: string;
  kind: "training" | "certificate" | "campus";
  period: string | null;
  link: string | null;
  source: string | null;
  applyEnd: string | null;
  pointsNote: string | null;
  description: string | null;
  target: string | null;
  status: "open" | "always" | "closed" | "unknown";
};
const STATUS_TEXT: Record<Activity["status"], string> = {
  open: "모집 중",
  always: "상시 준비 · 시험 일정 확인",
  closed: "지난 모집 · 다음 회차 참고",
  unknown: "신청 기간 확인 필요",
};
const STATUS_CLASS: Record<Activity["status"], string> = {
  open: "bg-success-light text-success",
  always: "bg-success-light text-success",
  closed: "bg-disabled text-muted",
  unknown: "bg-primary-light text-primary-hover",
};
function StatusBadge({ activity }: { activity: Activity }) {
  return (
    <span className={`inline-flex rounded-[20px] px-2 py-0.5 text-[12px] font-bold ${STATUS_CLASS[activity.status]}`}>
      {STATUS_TEXT[activity.status]}
      {activity.status === "open" && activity.applyEnd ? ` · ${activity.applyEnd.slice(5).replace("-", ".")} 마감` : ""}
    </span>
  );
}
const KIND_LABELS: Record<Activity["kind"], string> = {
  training: "교육·훈련",
  certificate: "자격증",
  campus: "교내 활동",
};

export function ActivityPlanner() {
  const current = useCurrentRoadmap();
  return (
    <AdvisorShell
      title="직무 관련 비교과"
      description="목표 직무에 도움이 되는 비교과 활동을 골라 학기 계획에 담습니다."
      actions={<ButtonLink href={ROUTES.ROADMAP}>로드맵으로</ButtonLink>}
    >
      <RoadmapTabs active="activities" />
      <ApiGate loading={current.loading && !current.roadmap} error={current.error} onRetry={current.reload}>
        {current.empty ? (
          <EmptyState>
            먼저 <a className="advisor-text-link" href={ROUTES.CAREER_SETUP}>로드맵을 만들어</a> 주세요.
          </EmptyState>
        ) : (
          current.roadmap && <Activities roadmap={current.roadmap} />
        )}
      </ApiGate>
    </AdvisorShell>
  );
}

function Activities({ roadmap }: { roadmap: RoadmapDetail }) {
  const router = useRouter();
  const params = useSearchParams();
  const { jobs } = useJobs();
  const job = jobs.find((j) => j.id === roadmap.jobId);
  const [jobOnly, setJobOnly] = useState(true);
  const list = useApi<{ items: Activity[] }>(
    jobOnly ? `/api/extracurriculars?jobId=${encodeURIComponent(roadmap.jobId)}` : "/api/extracurriculars",
  );
  const [term, setTerm] = useState(
    roadmap.terms.some((t) => t.term === params.get("term")) ? params.get("term")! : (roadmap.terms[0]?.term ?? ""),
  );
  const [selectedId, setSelectedId] = useState("");
  const [title, setTitle] = useState("");
  const [memo, setMemo] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const items = list.data?.items ?? [];
  const selected = items.find((a) => a.id === selectedId);
  const plannedIds = new Set(roadmap.terms.flatMap((t) => t.todos.map((todo) => todo.activityId).filter(Boolean)));
  const plannedActivities = roadmap.terms.flatMap((t) => t.todos.filter((todo) => todo.type !== "course"));

  async function add(body: Record<string, unknown>) {
    setPending(true);
    setError(null);
    try {
      await api(`/api/roadmaps/${roadmap.id}/todos`, { method: "POST", body: { term, ...body } });
      router.push(`${ROUTES.ROADMAP}?term=${term}&added=1`);
    } catch (e) {
      setError(toApiError(e));
      setPending(false);
    }
  }
  function addCustom(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) return;
    add({ type: "custom", title: title.trim(), memo: memo.trim() || null });
  }
  return (
    <div className="advisor-grid advisor-grid-courses">
      <Card title="비교과 추천 목록">
        <Checkbox checked={jobOnly} onChange={setJobOnly}>
          {job?.name ?? "목표 직무"} 관련 활동만
        </Checkbox>
        <ApiGate loading={list.loading && !list.data} error={list.error} onRetry={list.reload} variant="search">
          {items.length ? (
            items.map((a) => (
              <button
                key={a.id}
                className={`advisor-result ${selectedId === a.id ? "is-selected" : ""}`}
                onClick={() => setSelectedId(a.id)}
                aria-pressed={selectedId === a.id}
              >
                <span className="advisor-row advisor-between">
                  <strong>{a.title}</strong>
                  <StatusBadge activity={a} />
                </span>
                <span className="advisor-caption">
                  {KIND_LABELS[a.kind] ?? a.kind}
                  {a.pointsNote ? ` · 비교과 ${a.pointsNote}` : ""}
                  {a.period ? ` · ${a.period}` : ""}
                  {plannedIds.has(a.id) ? " · 이미 담은 활동" : ""}
                </span>
              </button>
            ))
          ) : (
            <EmptyState>
              {jobOnly
                ? "이 직무에 연결된 비교과가 아직 없어요. 체크를 해제해 전체 목록을 보거나 직접 추가해 보세요."
                : "등록된 비교과 자료가 아직 없어요. 오른쪽에서 직접 추가할 수 있습니다."}
            </EmptyState>
          )}
        </ApiGate>
        <hr className="advisor-divider" />
        <h3 className="advisor-strong">계획에 담은 비교과·기타</h3>
        {plannedActivities.length ? (
          plannedActivities.map((todo) => (
            <p className="advisor-caption" key={todo.id}>
              {termLabel(todo.term)} · {todoName(todo)}
            </p>
          ))
        ) : (
          <p className="advisor-caption">아직 담은 활동이 없습니다.</p>
        )}
      </Card>
      <Card title="학기에 담기">
        <Field label="담을 학기" htmlFor="activity-term">
          <Select id="activity-term" value={term} onChange={(e) => setTerm(e.target.value)}>
            {roadmap.terms.map((s) => (
              <option key={s.term} value={s.term}>
                {termLabel(s.term)}
              </option>
            ))}
          </Select>
        </Field>
        {selected ? (
          <div className="advisor-inset">
            <div className="advisor-row advisor-between">
              <strong>{selected.title}</strong>
              <StatusBadge activity={selected} />
            </div>
            <p className="advisor-caption">
              {KIND_LABELS[selected.kind] ?? selected.kind}
              {selected.source ? ` · ${selected.source}` : ""}
              {selected.period ? ` · ${selected.period}` : ""}
            </p>
            {selected.description && <p className="advisor-caption">{selected.description}</p>}
            {selected.target && <p className="advisor-caption">대상: {selected.target}</p>}
            <p className="advisor-caption">
              비교과 포인트: {selected.pointsNote ?? "미확인 (원문 공지에서 확인해 주세요)"}
            </p>
            {(selected.status === "closed" || selected.status === "unknown") && (
              <p className="advisor-caption">
                {selected.status === "closed"
                  ? "이번 모집은 끝났어요. 매년·매 학기 비슷한 시기에 열리는 경우가 많으니 다음 회차를 계획으로 담아 두세요."
                  : "신청 기간이 확인되지 않았어요. 신청 전 원문 공지에서 일정을 꼭 확인해 주세요."}
              </p>
            )}
            {selected.link && (
              <a className="advisor-text-link" href={selected.link} target="_blank" rel="noopener noreferrer">
                원문 공지 보기
              </a>
            )}
            <div className="mt-3">
              <Button
                onClick={() => add({ type: "extracurricular", refId: selected.id })}
                disabled={pending || plannedIds.has(selected.id)}
              >
                {plannedIds.has(selected.id) ? "이미 담은 활동" : `${termLabel(term)}에 담기`}
              </Button>
            </div>
          </div>
        ) : (
          <p className="advisor-caption">왼쪽 목록에서 활동을 고르거나 아래에서 직접 추가하세요.</p>
        )}
        <hr className="advisor-divider" />
        <form className="advisor-stack advisor-stack-tight" onSubmit={addCustom}>
          <h3 className="advisor-strong">직접 추가 (공모전, 스터디, 자격증 준비 등)</h3>
          <Field label="활동 이름" htmlFor="activity-title">
            <input
              id="activity-title"
              className="advisor-input"
              maxLength={100}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="예: 정보처리기사 필기 준비"
            />
          </Field>
          <Field label="메모 (나만 보기)" htmlFor="activity-memo">
            <input
              id="activity-memo"
              className="advisor-input"
              maxLength={1000}
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
            />
          </Field>
          <div>
            <Button type="submit" variant="secondary" disabled={pending || !title.trim()}>
              직접 추가
            </Button>
          </div>
        </form>
        {error && <ApiErrorNotice error={error} />}
        {!error && pending && <Notice>담는 중…</Notice>}
      </Card>
    </div>
  );
}
