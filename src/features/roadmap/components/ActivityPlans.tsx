"use client";
import { useState } from "react";
import { AdvisorShell } from "@/components/layout/AdvisorShell";
import {
  Button,
  ButtonLink,
  Card,
  Field,
  Input,
  Notice,
  Toast,
  Select,
} from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import { activityExamples, activityTypes } from "../model/mock-data";
import { plansFor, studentSummary, termLabel } from "../model/prototype-data";
import { currentGradeOf, roadmapActions, useRoadmapStore } from "../model/prototype-store";
import { useApi } from "@/lib/client/api";
import { RoadmapGate } from "./RoadmapGate";

// GET /api/extracurriculars 항목
type Activity = {
  id: string;
  title: string;
  kind: "training" | "certificate" | "campus";
  link: string | null;
  source: string | null;
  sourceType: "school" | "external";
  description: string | null;
  applyEnd: string | null;
  status: "open" | "always" | "unknown" | "closed";
};
const STATUS_TEXT: Record<Activity["status"], string> = {
  open: "모집 중",
  always: "상시 준비",
  unknown: "신청 기간 미확인",
  closed: "지난 모집",
};

export function ActivityPlans() {
  return (
    <RoadmapGate>
      <ActivityPlansLoader />
    </RoadmapGate>
  );
}

function ActivityPlansLoader() {
  const { data } = useRoadmapStore();
  const { data: list, error } = useApi<{ items: Activity[] }>(
    `/api/extracurriculars?jobId=${encodeURIComponent(data.jobId ?? "")}`,
  );
  const { data: fallback } = useApi<{ items: Activity[] }>(
    list && !list.items.length ? "/api/extracurriculars" : null,
  );
  // 직무에 연결된 활동이 없으면 전체 목록을 보여 준다
  const activities = list?.items.length ? list.items : fallback?.items;
  if (error) return <Notice error>{error.message}</Notice>;
  if (!activities) return <p className="advisor-caption p-8">비교과 목록을 불러오는 중…</p>;
  if (!activities.length) return <p className="advisor-caption p-8">등록된 비교과가 없습니다.</p>;
  return <ActivityPlansView activities={activities} />;
}

function ActivityPlansView({ activities }: { activities: Activity[] }) {
  const { data: state, me } = useRoadmapStore();
  const { settings, semesters } = state;
  const [filter, setFilter] = useState("all");
  const [choice, select] = useState<Activity>(activities[0]);
  const [pending, setPending] = useState(false);
  const [failed, setFailedMessage] = useState("");
  const [term, setTerm] = useState("");
  const [saved, setSaved] = useState(false);
  const semester =
    semesters.find((s) => s.id === term) ?? semesters[1] ?? semesters[0];
  function matchesChoice(plan: { activityId?: string; title: string }) {
    return plan.activityId
      ? plan.activityId === choice.id
      : plan.title === choice.title;
  }
  const existing = semester && plansFor(semester).find(matchesChoice);
  function reset() {
    setSaved(false);
    setFailedMessage("");
  }
  function choose(a: Activity) {
    select(a);
    reset();
  }
  async function add(memo: string) {
    if (!semester || pending) return;
    setPending(true);
    // 이미 담은 활동이면 메모만 바꾼다
    const result = existing?.todoId
      ? await roadmapActions.setTodoMemo(existing.todoId, memo)
      : await roadmapActions.addActivity(semester.id, choice.id, memo);
    setPending(false);
    setFailedMessage(result.ok ? "" : result.error.message);
    setSaved(result.ok);
  }
  return (
    <AdvisorShell
      title="직무 관련 비교과 추천"
      description={`${settings.job} · 활동을 선택해 로드맵에 담습니다.`}
      studentSummary={studentSummary(settings, currentGradeOf(me?.profile))}
      season="fall"
      pose={saved ? 5 : 14}
      actions={<ButtonLink href={ROUTES.ROADMAP}>로드맵으로</ButtonLink>}
    >
      <div className="advisor-grid activity-grid">
        <Card title="비교과 후보">
          <div className="advisor-row">
            {Object.entries({ all: "전체", ...activityTypes }).map(
              ([id, name]) => (
                <button
                  key={id}
                  className={`advisor-tab advisor-tab-soft ${id === filter ? "is-active" : ""}`}
                  aria-pressed={id === filter}
                  onClick={() => {
                    setFilter(id);
                    choose(
                      activities.find((a) => a.kind === id) ?? activities[0],
                    );
                  }}
                >
                  {name}
                </button>
              ),
            )}
          </div>
          <p className="advisor-caption">
            외부 출처와 신청 기간이 확인된 정보부터 표시합니다.
          </p>
          {activities
            .filter((a) => filter === "all" || filter === a.kind)
            .map((a) => (
              <article
                className="activity-choice"
                key={a.id}
                data-selected={choice.id === a.id}
              >
                <ActivityTitle item={a} />
                <p className="advisor-caption">
                  {a.description ?? activityExamples[a.kind].description}
                </p>
                <div className="advisor-row">
                  {a.link && (
                  <a
                    href={a.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="advisor-tab advisor-tab-soft"
                    aria-label={a.source + " 출처 보기 (새 창)"}
                  >
                    출처 보기
                  </a>
                  )}
                  <button
                    className={`advisor-tab advisor-tab-soft ${choice.id === a.id ? "is-active" : ""}`}
                    aria-pressed={choice.id === a.id}
                    aria-label={a.title + " 선택"}
                    onClick={() => choose(a)}
                  >
                    {choice.id === a.id ? "선택됨" : "선택"}
                  </button>
                </div>
              </article>
            ))}
        </Card>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            add(String(new FormData(e.currentTarget).get("memo") ?? ""));
          }}
        >
          <Card title="로드맵에 담기">
            <div>
              <ActivityTitle item={choice} />
            </div>
            <Field label="담을 학기" htmlFor="activity-term">
              <Select
                id="activity-term"
                value={semester?.id ?? ""}
                onChange={(e) => {
                  setTerm(e.target.value);
                  reset();
                }}
              >
                {semesters.map((s) => (
                  <option key={s.id} value={s.id}>
                    {termLabel(s.id)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="활동 유형" htmlFor="activity-kind">
              <Input
                readOnly
                id="activity-kind"
                value={activityTypes[choice.kind]}
              />
            </Field>
            <Field label="계획 메모" htmlFor="activity-memo">
              <Input
                key={choice.id + semester?.id}
                name="memo"
                id="activity-memo"
                maxLength={1000}
                defaultValue={existing?.memo ?? ""}
                placeholder={`예) ${activityExamples[choice.kind].memo}`}
                onChange={reset}
              />
            </Field>
            {saved && semester ? (
              <Toast onDismiss={() => setSaved(false)}>
                {termLabel(semester.id)} 비교과 계획에 추가했습니다.
              </Toast>
            ) : (
              <div>
                <Button type="submit" disabled={!semester || pending}>
                  {pending
                    ? "저장 중…"
                    : existing
                      ? "계획 메모 저장"
                      : "비교과 계획에 추가"}
                </Button>
              </div>
            )}
            {failed && <Notice error>{failed}</Notice>}
            <div className="advisor-inset">
              <strong>외부 정보 확인</strong>
              <p className="advisor-caption">
                신청 여부와 상세 일정은 원문에서 확인합니다.
              </p>
            </div>
          </Card>
        </form>
      </div>
    </AdvisorShell>
  );
}
function ActivityTitle({ item }: { item: Activity }) {
  return (
    <>
      <h3 className="font-bold">{item.title}</h3>
      <p className="advisor-caption">
        {[
          item.source,
          activityTypes[item.kind],
          STATUS_TEXT[item.status] +
            (item.applyEnd ? ` (~${item.applyEnd})` : ""),
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
    </>
  );
}
