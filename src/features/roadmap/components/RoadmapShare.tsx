"use client";

import { useState } from "react";
import { EntryShell } from "@/components/layout/EntryShell";
import { useRouter } from "next/navigation";
import { AdvisorShell } from "@/components/layout/AdvisorShell";
import {
  Button,
  ButtonLink,
  Card,
  Checkbox,
  EmptyState,
  Field,
  Input,
  Notice,
  RadioGroup,
} from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import {
  getRoadmapId,
  roadmapActions,
  usePrototype,
} from "../model/prototype-store";
import { RoadmapGate } from "./RoadmapGate";
import {
  plansFor,
  courseById,
  termLabel,
  type ShareSettings,
} from "../model/prototype-data";

export function RoadmapShare() {
  return (
    <RoadmapGate>
      <ShareLoaded />
    </RoadmapGate>
  );
}
function ShareLoaded() {
  const state = usePrototype();
  return (
    <ShareForm
      key={getRoadmapId() ?? ""}
      initial={state.share}
      initialDescription={state.description ?? ""}
    />
  );
}
function ShareForm({
  initial,
  initialDescription,
}: {
  initial: ShareSettings;
  initialDescription: string;
}) {
  const router = useRouter();
  const [changes, setDraft] = useState<ShareSettings | null>(null);
  const draft = changes ?? initial;
  const [description, setDescription] = useState(initialDescription);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const dirty =
    JSON.stringify(initial) !== JSON.stringify(draft) ||
    description.trim() !== initialDescription.trim();
  const toggle = (
    key: "title" | "courses" | "activities" | "memos",
    value: boolean,
  ) => setDraft({ ...draft, [key]: value });
  const [step, setStep] = useState<"edit" | "public" | "private" | "copied">(
    "edit",
  );
  async function save(next: ShareSettings) {
    setPending(true);
    const saved =
      description.trim() !== initialDescription.trim()
        ? await roadmapActions.setDescription(description)
        : { ok: true as const };
    const result = saved.ok ? await roadmapActions.saveShare(next) : saved;
    setPending(false);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    setError("");
    setDraft(null);
    setStep(next.visibility);
  }
  async function copy() {
    const id = getRoadmapId();
    if (!id) return;
    // 공개 로드맵은 선배 로드맵 화면에서 열린다(로그인한 학생만 볼 수 있음)
    const link = new URL(ROUTES.SENIOR_ROADMAPS, window.location.origin);
    link.searchParams.set("id", id);
    try {
      await navigator.clipboard.writeText(link.href);
      setError("");
      setStep("copied");
    } catch {
      setError(
        "링크를 복사하지 못했어요. 브라우저의 클립보드 권한을 확인해 주세요.",
      );
    }
  }
  if (step !== "edit") {
    const published = step === "public";
    const copied = step === "copied";
    return (
      <EntryShell
        section={published ? "공개 완료" : copied ? "링크 복사" : "비공개"}
        title={
          published
            ? "선배 로드맵에 공개했어요"
            : copied
              ? "링크를 복사했어요"
              : "나만 볼 수 있어요"
        }
        description={
          published
            ? "선택한 항목만 공개돼요. 이름과 이수 내역은 보이지 않아요."
            : copied
              ? "공개를 해제하면 이 링크로 볼 수 없어요."
              : "선배 로드맵 목록에서 내려갔어요."
        }
      >
        {published ? (
          <>
            <Button onClick={copy}>공개 링크 복사</Button>
            <Button
              variant="secondary"
              onClick={() => save({ ...draft, visibility: "private" })}
            >
              비공개로 전환
            </Button>
          </>
        ) : (
          <Button onClick={() => setStep("edit")}>
            {copied ? "공개 설정으로" : "공개 범위 변경"}
          </Button>
        )}
        <ButtonLink href={ROUTES.ROADMAP}>내 로드맵</ButtonLink>
        {error && <Notice error>{error}</Notice>}
        <p className="entry-preview-note">
          링크는 로그인한 학생만 열 수 있어요.
        </p>
      </EntryShell>
    );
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
        <form
          onSubmit={(event) => {
            event.preventDefault();
            save(draft);
          }}
        >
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
              onChange={(visibility) => setDraft({ ...draft, visibility })}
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
            <hr className="advisor-divider" />
            <Field label="작성자 별칭 (선택, 20자)" htmlFor="share-alias">
              <Input
                id="share-alias"
                maxLength={20}
                value={draft.authorAlias ?? ""}
                placeholder="예) 웹개발 지망 3학년"
                onChange={(e) =>
                  setDraft({ ...draft, authorAlias: e.target.value || null })
                }
              />
            </Field>
            <Field label="로드맵 소개 (선택, 300자)" htmlFor="share-description">
              <Input
                id="share-description"
                maxLength={300}
                value={description}
                placeholder="후배에게 이 계획을 한두 문장으로 소개해 주세요"
                onChange={(e) => setDescription(e.target.value)}
              />
            </Field>
            <p className="advisor-caption">
              공개로 전환하기 전까지 비공개 상태입니다. 이수 내역과 포트폴리오는
              각각 별도로 관리합니다.
            </p>
            <p className="advisor-caption">
              실명은 어떤 경우에도 공개되지 않아요. 별칭을 비우면 익명으로
              보여요.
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
              <Button type="submit" disabled={pending}>
                {pending ? "저장 중…" : "공개 설정 저장"}
              </Button>
            </div>
          </Card>
        </form>
        <Card title="공개 미리보기">
          <Preview draft={draft} />
          <Button
            variant="secondary"
            disabled={initial.visibility !== "public" || dirty}
            onClick={copy}
          >
            공개 링크 복사
          </Button>
          <p className="advisor-caption">
            공개로 저장한 뒤 복사할 수 있어요.
          </p>
        </Card>
      </div>
    </AdvisorShell>
  );
}

function Preview({ draft }: { draft: ShareSettings }) {
  const state = usePrototype();
  const activities = state.semesters.flatMap((s) =>
    plansFor(s).map((plan) => ({ ...plan, term: s.id })),
  );
  return (
    <>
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
      {draft.memos && !draft.courses && state.semesters.some((s) => s.memo) && (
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
            <p className="advisor-caption">아직 담은 비교과 활동이 없습니다.</p>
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
    </>
  );
}
