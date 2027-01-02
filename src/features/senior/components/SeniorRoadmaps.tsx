"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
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
import { termLabel } from "@/features/roadmap/model/prototype-data";
import {
  copyPublicRoadmap,
  useRoadmapStore,
} from "@/features/roadmap/model/prototype-store";
import { RoadmapGate } from "@/features/roadmap/components/RoadmapGate";
import { useApi } from "@/lib/client/api";

// GET /api/public-roadmaps 항목
interface PublicItem {
  id: string;
  title: string | null;
  majorId: string;
  majorName: string | null;
  jobId: string | null;
  jobName: string | null;
  authorAlias: string | null;
  description: string | null;
}
// GET /api/public-roadmaps/{id}
interface PublicDetail extends PublicItem {
  terms: {
    term: string;
    order: number;
    grade: number | null;
    creditLimit: number;
    memo: string | null;
    courses: { courseId: string; name: string; credits: number }[];
    activities: { activityId: string; title: string }[];
  }[];
}
const REASON_TEXT: Record<string, string> = {
  expected_offering: "같은 학기 개설 이력만 있어요. 개설 여부를 확인하세요.",
  not_offered: "이 학기에는 개설 근거가 없어요. 다른 학기로 옮겨 주세요.",
};

export function SeniorRoadmaps() {
  return (
    <RoadmapGate allowEmpty>
      <SeniorRoadmapsView />
    </RoadmapGate>
  );
}

function SeniorRoadmapsView() {
  const params = useSearchParams();
  const { status, data, draft, me, jobs } = useRoadmapStore();
  const settings = draft ?? data.settings;
  const [copied, setCopied] = useState<
    { term: string; name: string; reason: string }[] | null
  >(null);
  const [search, setQuery] = useState<string | null>(null);
  // 처음에는 검색어 없이 전체를 보여 주고, 내 목표 직무와 같은 로드맵을 위로 올린다
  const query = search ?? "";
  const [debounced, setDebounced] = useState(query);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);
  const [majorOnly, setMajorOnly] = useState(!!me?.profile?.majorId);
  const [selected, setSelected] = useState<string | null>(params.get("id"));
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const { data: config } = useApi<{ nextTerm: string }>("/api/academic-config");

  const listParams = new URLSearchParams({ pageSize: "30" });
  if (debounced) listParams.set("query", debounced);
  if (majorOnly && me?.profile?.majorId) listParams.set("major", me.profile.majorId);
  const list = useApi<{ items: PublicItem[]; total: number }>(
    `/api/public-roadmaps?${listParams}`,
  );
  const results = [...(list.data?.items ?? [])].sort(
    (a, b) =>
      Number(b.jobName === settings.job) - Number(a.jobName === settings.job),
  );
  const selectedId = selected ?? results[0]?.id ?? null;
  const detail = useApi<PublicDetail>(selectedId ? `/api/public-roadmaps/${selectedId}` : null);
  const roadmap = detail.data && detail.data.id === selectedId ? detail.data : null;
  const majorName =
    results.find((item) => item.majorId === me?.profile?.majorId)?.majorName ??
    settings.major ??
    "내 전공";

  async function copy() {
    if (!roadmap) return;
    // 시작 학기: 진로·학업 조건에서 고른 값 > 내 로드맵 첫 학기 > 다음 학기
    const startTerm =
      draft?.startTerm ??
      (status === "ready" ? data.settings.startTerm : config?.nextTerm);
    const targetJob = jobs.find((job) => job.name === draft?.job);
    setPending(true);
    const result = await copyPublicRoadmap(roadmap.id, {
      ...(startTerm ? { startTerm } : {}),
      ...(draft ? { creditLimit: draft.creditLimit } : {}),
      ...(targetJob ? { targetJobId: targetJob.id } : {}),
    });
    setPending(false);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    const names = new Map(
      roadmap.terms.flatMap((t) => t.courses.map((c) => [c.courseId, c.name] as const)),
    );
    setError("");
    setCopied(
      result.reviewItems.map((item) => ({
        term: item.term,
        name: names.get(item.courseId) ?? item.courseId,
        reason: REASON_TEXT[item.reasonCode] ?? "개설 여부를 확인하세요.",
      })),
    );
  }
  if (copied) {
    const target = copied[0]?.term;
    return (
      <EntryShell
        section="복사 완료"
        title="내 로드맵으로 복사했어요"
        description={
          copied.length ? (
            <>
              {"다시 확인할 과목 " + copied.length + "개"}
              {copied.map((item) => (
                <span className="block" key={item.term + item.name}>
                  {termLabel(item.term)} · {item.name} · {item.reason}
                </span>
              ))}
            </>
          ) : (
            "복사한 로드맵이 대표 로드맵이 됐어요. 학기별 계획과 졸업요건을 확인해 보세요."
          )
        }
      >
        <ButtonLink
          variant="primary"
          href={target ? `${ROUTES.ROADMAP}?term=${target}` : ROUTES.ROADMAP}
        >
          {target ? "해당 학기 확인" : "내 로드맵 보기"}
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
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelected(null);
              }}
              placeholder="직무, 제목, 소개로 검색"
            />
          </Field>
          {me?.profile?.majorId && (
            <div className="advisor-row" role="group" aria-label="전공 필터">
              <button
                className={`advisor-tab advisor-tab-soft ${majorOnly ? "is-active" : ""}`}
                onClick={() => {
                  setMajorOnly(true);
                  setSelected(null);
                }}
                aria-pressed={majorOnly}
              >
                {majorName}
              </button>
              <button
                className={`advisor-tab advisor-tab-soft ${!majorOnly ? "is-active" : ""}`}
                onClick={() => {
                  setMajorOnly(false);
                  setSelected(null);
                }}
                aria-pressed={!majorOnly}
              >
                모든 전공
              </button>
            </div>
          )}
          <p className="advisor-caption" role="status">
            {list.loading && !list.data
              ? "공개 로드맵을 찾는 중…"
              : `공개 로드맵 ${list.data?.total ?? 0}건`}
          </p>
          {list.error && <Notice error>{list.error.message}</Notice>}
          <div className="grid gap-2 max-h-[52dvh] overflow-y-auto p-1">
          {results.map((item) => (
            <button
              key={item.id}
              className={`advisor-result ${selectedId === item.id ? "is-selected" : ""}`}
              onClick={() => setSelected(item.id)}
              aria-pressed={selectedId === item.id}
            >
              <strong>{item.title ?? "제목 비공개 로드맵"}</strong>
              <span className="advisor-caption">
                {[item.majorName, item.jobName, item.authorAlias ?? "익명 선배"]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
              <span className="advisor-caption">
                {selectedId === item.id ? "선택된 로드맵" : "자세히 보기"}
              </span>
            </button>
          ))}
          </div>
          {list.data && !results.length && (
            <EmptyState>
              조건에 맞는 공개 로드맵이 없어요. 검색어나 전공 필터를 바꿔
              보세요.
            </EmptyState>
          )}
        </Card>
        {roadmap ? (
          <Card title={roadmap.title ?? "제목 비공개 로드맵"}>
            <p className="advisor-caption">
              {[roadmap.jobName, roadmap.authorAlias ?? "익명 선배"]
                .filter(Boolean)
                .join(" · ")}
            </p>
            {roadmap.description && (
              <p className="advisor-body">{roadmap.description}</p>
            )}
            <div>
              {roadmap.terms.map((term) => (
                <div className="advisor-list-item" key={term.term}>
                  <strong>
                    {term.grade ? `${term.grade}학년 ` : ""}
                    {termLabel(term.term)}
                  </strong>
                  <p className="advisor-caption">
                    {[
                      ...term.courses.map((c) => c.name),
                      ...term.activities.map((a) => `비교과 · ${a.title}`),
                    ].join(" · ") || "공개된 항목이 없어요."}
                  </p>
                  {term.memo && (
                    <p className="advisor-caption">메모 · {term.memo}</p>
                  )}
                </div>
              ))}
            </div>
            <div className="advisor-inset">
              <strong>내 계획에 가져오기</strong>
              <p className="advisor-caption">
                선배의 학기 순서를 유지해 내 시작 학기부터 옮깁니다. 내 학기
                개설 여부와 학점 상한을 확인해 알려 드려요.
              </p>
            </div>
            {error && <Notice error>{error}</Notice>}
            <div>
              {me?.profile ? (
                <Button onClick={() => setConfirming(true)} disabled={pending}>
                  {pending ? "복사 중…" : "선택해 내 로드맵에 복사"}
                </Button>
              ) : (
                <ButtonLink href={ROUTES.CAREER_SETUP}>
                  학업 정보를 먼저 입력해 주세요
                </ButtonLink>
              )}
              <ConfirmDialog
                open={confirming}
                title="내 로드맵에 복사할까요?"
                description="새 로드맵으로 복사해 대표 로드맵으로 지정합니다. 기존 로드맵은 지워지지 않고, 복사본은 비공개로 시작합니다."
                confirmLabel="복사"
                onClose={() => setConfirming(false)}
                onConfirm={() => {
                  setConfirming(false);
                  void copy();
                }}
              />
            </div>
          </Card>
        ) : (
          <Card title="로드맵 미리보기">
            {detail.error ? (
              <Notice error>{detail.error.message}</Notice>
            ) : (
              <EmptyState>
                {selectedId && detail.loading
                  ? "로드맵을 불러오는 중…"
                  : "왼쪽 목록에서 로드맵을 선택해 주세요."}
              </EmptyState>
            )}
          </Card>
        )}
      </div>
    </AdvisorShell>
  );
}
