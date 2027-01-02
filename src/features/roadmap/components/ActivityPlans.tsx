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
import {
  activityExamples,
  activityTypes,
  extracurricularsResponse,
} from "../model/mock-data";
import { plansFor, studentSummary, termLabel } from "../model/prototype-data";
import { savePrototype, usePrototype } from "../model/prototype-store";

const activities = extracurricularsResponse.items;
type Activity = (typeof activities)[number];

export function ActivityPlans() {
  const { settings, semesters } = usePrototype();
  const [filter, setFilter] = useState("all");
  const [choice, select] = useState<Activity>(activities[0]);
  const [term, setTerm] = useState("");
  const [saved, setSaved] = useState(false);
  const [failed, setFailed] = useState(false);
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
    setFailed(false);
  }
  function choose(a: Activity) {
    select(a);
    reset();
  }
  function add(memo: string) {
    if (!semester) return;
    const ok = savePrototype((state) => ({
      ...state,
      semesters: state.semesters.map((s) => {
        if (s.id !== semester.id) return s;
        const plans = plansFor(s);
        const entry = {
          activityId: choice.id,
          title: choice.title,
          memo: memo.trim(),
        };
        return {
          ...s,
          activityPlans: plans.some(matchesChoice)
            ? plans.map((a) => (matchesChoice(a) ? entry : a))
            : [...plans, entry],
        };
      }),
    }));
    setFailed(!ok);
    setSaved(ok);
  }
  return (
    <AdvisorShell
      title="직무 관련 비교과 추천"
      description={`${settings.job} · 활동을 선택해 로드맵에 담습니다.`}
      studentSummary={studentSummary(settings)}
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
                  {activityExamples[a.kind].description}
                </p>
                <div className="advisor-row">
                  <a
                    href={a.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="advisor-tab advisor-tab-soft"
                    aria-label={a.source + " 출처 보기 (새 창)"}
                  >
                    출처 보기
                  </a>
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
                defaultValue={
                  existing?.memo ?? activityExamples[choice.kind].memo
                }
                onChange={reset}
              />
            </Field>
            {saved && semester ? (
              <Toast onDismiss={() => setSaved(false)}>
                {termLabel(semester.id)} 비교과 계획에 추가했습니다.
              </Toast>
            ) : (
              <div>
                <Button type="submit" disabled={!semester}>
                  비교과 계획에 추가
                </Button>
              </div>
            )}
            {failed && (
              <Notice error>
                저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.
              </Notice>
            )}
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
        {item.source} · {activityExamples[item.kind].sourceType} 예시
      </p>
    </>
  );
}
