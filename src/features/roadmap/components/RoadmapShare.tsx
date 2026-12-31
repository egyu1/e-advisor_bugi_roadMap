"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AdvisorShell } from "@/components/layout/AdvisorShell";
import { ApiErrorNotice, ApiGate } from "@/components/layout/ApiState";
import { Button, ButtonLink, Card, Checkbox, EmptyState, RadioGroup } from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import { api, toApiError, useApi, type ApiError } from "@/lib/client/api";
import { termLabel, todoName, useCurrentRoadmap, useJobs, type RoadmapDetail } from "@/lib/client/data";

type Visibility = {
  id: string;
  visibility: "private" | "public";
  showIdentity: boolean;
  showCourses: boolean;
  showActivities: boolean;
  showTermNotes: boolean;
};

export function RoadmapShare() {
  const current = useCurrentRoadmap();
  const settings = useApi<Visibility>(current.roadmap ? `/api/roadmaps/${current.roadmap.id}/visibility` : null);
  return (
    <AdvisorShell
      title="로드맵 공개 설정"
      description="내 로드맵의 공개 여부와 공개 화면에 표시할 항목을 설정합니다."
      actions={<ButtonLink href={ROUTES.ROADMAP}>로드맵으로</ButtonLink>}
    >
      <ApiGate
        loading={(current.loading && !current.roadmap) || (!!current.roadmap && !settings.data && !settings.error)}
        error={current.error ?? settings.error}
        onRetry={() => {
          current.reload();
          settings.reload();
        }}
      >
        {current.empty ? (
          <EmptyState>
            먼저 <a className="advisor-text-link" href={ROUTES.CAREER_SETUP}>로드맵을 만들어</a> 주세요.
          </EmptyState>
        ) : (
          current.roadmap &&
          settings.data && <ShareForm key={settings.data.id} roadmap={current.roadmap} initial={settings.data} />
        )}
      </ApiGate>
    </AdvisorShell>
  );
}

function ShareForm({ roadmap, initial }: { roadmap: RoadmapDetail; initial: Visibility }) {
  const router = useRouter();
  const { jobs } = useJobs();
  const job = jobs.find((j) => j.id === roadmap.jobId);
  const [draft, setDraft] = useState(initial);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const toggle = (key: "showIdentity" | "showCourses" | "showActivities" | "showTermNotes", value: boolean) =>
    setDraft((current) => ({ ...current, [key]: value }));
  const activities = roadmap.terms.flatMap((t) => t.todos.filter((todo) => todo.type !== "course"));
  async function save(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const { visibility, showIdentity, showCourses, showActivities, showTermNotes } = draft;
      await api(`/api/roadmaps/${roadmap.id}/visibility`, {
        method: "PUT",
        body: { visibility, showIdentity, showCourses, showActivities, showTermNotes },
      });
      router.push(ROUTES.ROADMAP);
    } catch (e) {
      setError(toApiError(e));
      setPending(false);
    }
  }
  return (
    <div className="advisor-grid">
      <form onSubmit={save}>
        <Card title="공개 범위">
          <RadioGroup<Visibility["visibility"]>
            label="로드맵 공개 범위"
            name="visibility"
            value={draft.visibility}
            options={[
              { value: "private", label: "비공개 · 나만 보기" },
              { value: "public", label: "공개 · 학생이 선배 로드맵에서 찾을 수 있음" },
            ]}
            onChange={(visibility) => setDraft((current) => ({ ...current, visibility }))}
          />
          <hr className="advisor-divider" />
          <h2 className="advisor-card-title">공개 항목</h2>
          <Checkbox checked={draft.showIdentity} onChange={(v) => toggle("showIdentity", v)}>
            목표 직무와 로드맵 제목
          </Checkbox>
          <Checkbox checked={draft.showCourses} onChange={(v) => toggle("showCourses", v)}>
            학기별 과목 계획
          </Checkbox>
          <Checkbox checked={draft.showActivities} onChange={(v) => toggle("showActivities", v)}>
            비교과 활동 계획
          </Checkbox>
          <Checkbox checked={draft.showTermNotes} onChange={(v) => toggle("showTermNotes", v)}>
            학기별 계획 메모
          </Checkbox>
          <p className="advisor-caption">
            이름과 이메일은 공개되지 않습니다. 이수 내역과 포트폴리오는 각각 별도로 관리합니다.
          </p>
          {error && <ApiErrorNotice error={error} />}
          <div className="advisor-row">
            <ButtonLink href={ROUTES.ROADMAP}>취소</ButtonLink>
            <Button type="submit" disabled={pending}>
              {pending ? "저장 중…" : "공개 설정 저장"}
            </Button>
          </div>
        </Card>
      </form>
      <Card title="공개 미리보기">
        {draft.visibility === "private" && <p className="advisor-caption">비공개 상태에서는 다른 학생에게 보이지 않습니다.</p>}
        {draft.showIdentity && (
          <div>
            <h3 className="advisor-strong">{roadmap.title}</h3>
            <p className="advisor-caption">{job?.name ?? roadmap.jobId}</p>
          </div>
        )}
        {draft.showCourses && (
          <div>
            {roadmap.terms.map((s) => {
              const courses = s.todos.filter((t) => t.type === "course");
              return (
                <div className="advisor-list-item" key={s.term}>
                  <strong>{termLabel(s.term)}</strong>
                  <p className="advisor-caption">
                    {courses.length ? courses.map(todoName).join(" · ") : "아직 담은 과목이 없습니다."}
                  </p>
                  {draft.showTermNotes && s.memo && <p className="advisor-caption">메모 · {s.memo}</p>}
                </div>
              );
            })}
          </div>
        )}
        {draft.showActivities && (
          <div className="advisor-list-item">
            <strong>비교과 계획</strong>
            {activities.length ? (
              activities.map((todo) => (
                <p className="advisor-caption" key={todo.id}>
                  {todoName(todo)} · {termLabel(todo.term)}
                </p>
              ))
            ) : (
              <p className="advisor-caption">아직 담은 비교과 활동이 없습니다.</p>
            )}
          </div>
        )}
        {!draft.showIdentity && !draft.showCourses && !draft.showActivities && !draft.showTermNotes && (
          <EmptyState>공개할 항목을 왼쪽에서 선택해 주세요.</EmptyState>
        )}
      </Card>
    </div>
  );
}
