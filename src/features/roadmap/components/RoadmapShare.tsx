"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AdvisorShell } from "@/components/layout/AdvisorShell";
import {
  Button,
  ButtonLink,
  Card,
  Checkbox,
  EmptyState,
  Notice,
  RadioGroup,
} from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import { usePrototype, savePrototype } from "../model/prototype-store";
import {
  plansFor,
  courseById,
  termLabel,
  type ShareSettings,
} from "../model/prototype-data";

export function RoadmapShare() {
  const state = usePrototype();
  return <ShareForm key={JSON.stringify(state.share)} initial={state.share} />;
}
function ShareForm({ initial }: { initial: ShareSettings }) {
  const state = usePrototype();
  const activities = state.semesters.flatMap((s) =>
    plansFor(s).map((plan) => ({ ...plan, term: s.id })),
  );
  const router = useRouter();
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState("");
  const toggle = (
    key: "title" | "courses" | "activities" | "memos",
    value: boolean,
  ) => setDraft((current) => ({ ...current, [key]: value }));
  function save(event: FormEvent) {
    event.preventDefault();
    if (!savePrototype((current) => ({ ...current, share: draft }))) {
      setError(
        "공개 설정을 브라우저에 저장하지 못했습니다. 다시 시도해 주세요.",
      );
      return;
    }
    router.push(ROUTES.ROADMAP);
  }
  return (
    <AdvisorShell
      title="로드맵 공개 설정"
      description="내 로드맵의 공개 여부와 공개 화면에 표시할 항목을 설정합니다."
      season="night"
      pose={9}
      actions={<ButtonLink href={ROUTES.ROADMAP}>로드맵으로</ButtonLink>}
    >
      <div className="advisor-grid">
        <form onSubmit={save}>
          <Card title="공개 범위">
            <RadioGroup<ShareSettings["visibility"]>
              label="로드맵 공개 범위"
              name="visibility"
              value={draft.visibility}
              options={[
                { value: "private", label: "비공개 · 나만 보기" },
                {
                  value: "public",
                  label: "공개 · 학생이 선배 로드맵에서 찾을 수 있음",
                },
              ]}
              onChange={(visibility) =>
                setDraft((current) => ({ ...current, visibility }))
              }
            />
            <hr className="advisor-divider" />
            <h2 className="advisor-card-title">공개 항목</h2>
            <Checkbox
              checked={draft.title}
              onChange={(value) => toggle("title", value)}
            >
              목표 직무와 로드맵 제목
            </Checkbox>
            <Checkbox
              checked={draft.courses}
              onChange={(value) => toggle("courses", value)}
            >
              학기별 과목 계획
            </Checkbox>
            <Checkbox
              checked={draft.activities}
              onChange={(value) => toggle("activities", value)}
            >
              비교과 활동 계획
            </Checkbox>
            <Checkbox
              checked={draft.memos}
              onChange={(value) => toggle("memos", value)}
            >
              학기별 계획 메모
            </Checkbox>
            <p className="advisor-caption">
              공개로 전환하기 전까지 비공개 상태입니다. 이수 내역과 포트폴리오는
              각각 별도로 관리합니다.
            </p>
            <p className="advisor-caption">
              현재는 공개 화면의 미리보기입니다. 설정을 저장해도 외부에 게시되지
              않습니다.
            </p>
            {error && <Notice error>{error}</Notice>}
            <div className="advisor-row">
              <Button
                variant="secondary"
                onClick={() => {
                  setDraft(initial);
                  setError("");
                  router.push(ROUTES.ROADMAP);
                }}
              >
                취소
              </Button>
              <Button type="submit">공개 설정 저장</Button>
            </div>
          </Card>
        </form>
        <Card title="공개 미리보기">
          {draft.title && (
            <div>
              <h3 className="advisor-strong">{state.title}</h3>
              <p className="advisor-caption">
                {state.settings.major} · {state.settings.job}
              </p>
            </div>
          )}
          {draft.courses && (
            <div>
              {state.semesters.map((s) => (
                <div className="advisor-list-item" key={s.id}>
                  <strong>{termLabel(s.id)}</strong>
                  <p className="advisor-caption">
                    {s.courses.length
                      ? s.courses
                          .map((c) => courseById(c.courseId).name)
                          .join(" · ")
                      : "아직 담은 과목이 없습니다."}
                  </p>
                  {draft.memos && s.memo && (
                    <p className="advisor-caption">메모 · {s.memo}</p>
                  )}
                </div>
              ))}
            </div>
          )}
          {draft.memos &&
            !draft.courses &&
            state.semesters.some((s) => s.memo) && (
              <div>
                {state.semesters
                  .filter((s) => s.memo)
                  .map((s) => (
                    <div key={s.id} className="advisor-list-item">
                      <strong>{termLabel(s.id)} 메모</strong>
                      <p className="advisor-caption">{s.memo}</p>
                    </div>
                  ))}
              </div>
            )}
          {draft.activities && (
            <div className="advisor-list-item">
              <strong>비교과 계획</strong>
              {activities.length ? (
                activities.map((plan) => (
                  <p className="advisor-caption" key={plan.term + plan.title}>
                    {plan.title} · {termLabel(plan.term)}
                    {draft.memos && plan.memo && " · " + plan.memo}
                  </p>
                ))
              ) : (
                <p className="advisor-caption">
                  아직 담은 비교과 활동이 없습니다.
                </p>
              )}
            </div>
          )}
          {!draft.title &&
            !draft.courses &&
            !draft.activities &&
            (!draft.memos || !state.semesters.some((s) => s.memo)) && (
              <EmptyState>
                {draft.memos
                  ? "공개할 학기별 메모가 없어요. 다른 공개 항목을 선택해 주세요."
                  : "공개할 항목을 왼쪽에서 선택해 주세요."}
              </EmptyState>
            )}
          <div>
            <Button
              variant="secondary"
              disabled
              aria-describedby="share-link-help"
            >
              공개 링크 복사
            </Button>
          </div>
          <p className="advisor-caption" id="share-link-help">
            공개 링크는 실제 공개 기능이 연결된 뒤 사용할 수 있습니다.
          </p>
        </Card>
      </div>
    </AdvisorShell>
  );
}
