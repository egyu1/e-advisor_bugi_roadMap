"use client";
import { offeringStatus } from "@/lib/terms";

import { SENIOR_ROADMAPS } from "../roadmaps-mock";
import { useState } from "react";
import { EntryShell } from "@/components/layout/EntryShell";
import { AdvisorShell } from "@/components/layout/AdvisorShell";
import {
  Button,
  ButtonLink,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  Notice,
} from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import {
  INITIAL_STATE,
  courseById,
  nextTerm,
  termLabel,
} from "@/features/roadmap/model/prototype-data";
import {
  usePrototype,
  savePrototype,
} from "@/features/roadmap/model/prototype-store";

export function SeniorRoadmaps() {
  const [copied, setCopied] = useState(false);
  const state = usePrototype();
  const [search, setQuery] = useState("");
  const query = search.trim().toLowerCase();
  const [majorOnly, setMajorOnly] = useState(() =>
    SENIOR_ROADMAPS.some((item) => item.major === state.settings.major),
  );
  const [selected, setSelected] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const results = SENIOR_ROADMAPS.filter(
    (item) =>
      (!majorOnly || item.major === state.settings.major) &&
      `${item.title} ${item.job} ${item.major}`.toLowerCase().includes(query),
  ).sort(
    (a, b) =>
      Number(b.job === state.settings.job) -
      Number(a.job === state.settings.job),
  );
  const roadmap = results.find((item) => item.id === selected) ?? results[0];
  function copy() {
    if (!roadmap) return;
    const start = state.settings.startTerm;
    let next = start;
    const terms = roadmap.semesters.map(() => {
      const term = next;
      next = nextTerm(term);
      return term;
    });
    const saved = savePrototype((current) => ({
      ...current,
      title: `${roadmap.title} · 내 로드맵`,
      settings: { ...current.settings, job: roadmap.job },
      share: { ...INITIAL_STATE.share },
      semesters: roadmap.semesters.map((s, i) => ({
        id: terms[i],
        creditLimit: current.settings.creditLimit,
        memo: "",
        activity: s.activity,
        courses: s.courses.map((courseId) => ({
          courseId,
          status: "planned" as const,
        })),
      })),
    }));
    if (!saved) {
      setError(
        "초안을 저장하지 못했습니다. 브라우저의 저장 공간 설정을 확인하고 다시 시도해 주세요.",
      );
      return;
    }
    setCopied(true);
  }
  if (copied) {
    const review = state.semesters.flatMap((semester) =>
      semester.courses
        .filter(
          (c) =>
            offeringStatus(courseById(c.courseId).offerings, semester.id) !==
            "listed",
        )
        .map((c) => ({ term: semester.id, name: courseById(c.courseId).name })),
    );
    const target = review[0]?.term ?? state.settings.startTerm;
    return (
      <EntryShell
        section="복사 완료"
        title="내 초안으로 복사했어요"
        description={
          review.length ? (
            <>
              {"다시 확인할 과목 " + review.length + "개"}
              {review.map((item) => (
                <span className="block" key={item.term + item.name}>
                  {termLabel(item.term)} · {item.name} 개설 여부를 확인하세요.
                </span>
              ))}
            </>
          ) : (
            "내 학기 개설 여부와 졸업요건을 편성 화면에서 확인합니다."
          )
        }
      >
        <ButtonLink variant="primary" href={ROUTES.ROADMAP + "?term=" + target}>
          해당 학기 확인
        </ButtonLink>
      </EntryShell>
    );
  }
  return (
    <AdvisorShell
      title="선배 로드맵"
      description="내 목표 직무와 일치하는 계획을 먼저 보여드려요."
      activeHref={ROUTES.SENIOR_ROADMAPS}
      pose={3}
    >
      <div className="advisor-grid advisor-grid-senior">
        <Card title="공개 로드맵 찾기">
          <Field label="검색" htmlFor="senior-query">
            <input
              className="advisor-input"
              id="senior-query"
              type="search"
              value={search}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="직무 또는 로드맵 제목으로 검색"
            />
          </Field>
          <div className="advisor-row" role="group" aria-label="전공 필터">
            <button
              className={`advisor-tab advisor-tab-soft ${majorOnly ? "is-active" : ""}`}
              onClick={() => setMajorOnly(true)}
              aria-pressed={majorOnly}
            >
              {state.settings.major}
            </button>
            <button
              className={`advisor-tab advisor-tab-soft ${!majorOnly ? "is-active" : ""}`}
              onClick={() => setMajorOnly(false)}
              aria-pressed={!majorOnly}
            >
              모든 전공
            </button>
          </div>
          <p className="advisor-caption" role="status">
            검색 결과 {results.length}건
          </p>
          <div className="grid gap-2 max-h-[52dvh] overflow-y-auto p-1">
            {results.map((item) => (
              <button
                key={item.id}
                className={`advisor-result ${roadmap?.id === item.id ? "is-selected" : ""}`}
                onClick={() => setSelected(item.id)}
                aria-pressed={roadmap?.id === item.id}
              >
                <strong>{item.title}</strong>
                <span className="advisor-caption">
                  {item.major} · {item.job} · {item.author}
                </span>
                <span className="advisor-caption">
                  {roadmap?.id === item.id ? "선택된 로드맵" : "자세히 보기"}
                </span>
              </button>
            ))}
          </div>
          {!results.length && (
            <EmptyState>
              조건에 맞는 공개 로드맵이 없어요. 검색어나 전공 필터를 바꿔
              보세요.
            </EmptyState>
          )}
        </Card>
        {roadmap ? (
          <Card title={roadmap.title}>
            <p className="advisor-body">{roadmap.description}</p>
            <div>
              {roadmap.semesters.map((semester) => (
                <div className="advisor-list-item" key={semester.label}>
                  <strong>{semester.label}</strong>
                  <p className="advisor-caption">
                    {semester.courses
                      .map((id) => courseById(id).name)
                      .join(" · ")}
                    {semester.activity ? ` · ${semester.activity}` : ""}
                  </p>
                </div>
              ))}
            </div>
            <div className="advisor-inset">
              <strong>내 계획에 가져오기</strong>
              <p className="advisor-caption">
                선택한 항목을 초안에 복사합니다. 내 학기 개설 여부와 졸업요건을
                편성 화면에서 확인합니다.
              </p>
            </div>
            {error && <Notice error>{error}</Notice>}
            <div>
              <Button onClick={() => setConfirming(true)}>
                선택해 내 로드맵에 복사
              </Button>
              <ConfirmDialog
                open={confirming}
                title="내 로드맵에 복사할까요?"
                description="현재 미리보기 계획을 대체하며, 공개 설정은 비공개로 시작합니다."
                confirmLabel="복사"
                onClose={() => setConfirming(false)}
                onConfirm={() => {
                  setConfirming(false);
                  copy();
                }}
              />
            </div>
          </Card>
        ) : (
          <Card title="로드맵 미리보기">
            <EmptyState>왼쪽 목록에서 로드맵을 선택해 주세요.</EmptyState>
          </Card>
        )}
      </div>
    </AdvisorShell>
  );
}
