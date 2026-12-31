"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AdvisorShell } from "@/components/layout/AdvisorShell";
import { ApiErrorNotice, ApiGate } from "@/components/layout/ApiState";
import { Button, Card, EmptyState, Field } from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import { api, toApiError, useApi, type ApiError } from "@/lib/client/api";
import { termLabel, useJobs, useMe } from "@/lib/client/data";
import { majorName } from "@/features/auth/components/ProfileStart";

type PublicSummary = { id: string; title: string | null; majorId: string | null; jobId: string | null };
type PublicDetail = PublicSummary & { terms: unknown };
type TermView = { term: string; items: string[] };

// 공개 로드맵의 terms 는 DB 뷰가 만든 JSON 이다. 배열·객체 형식을 모두 받아 학기별 항목 이름으로 정리한다.
function itemName(item: unknown, names: Map<string, string>): string | null {
  if (!item || typeof item !== "object") return typeof item === "string" ? item : null;
  const o = item as Record<string, unknown>;
  const nested = (o.course ?? o.activity) as Record<string, unknown> | null | undefined;
  const code = o.courseId ?? o.course_id;
  const name =
    o.title ?? o.name ?? nested?.name ?? nested?.title ?? (typeof code === "string" ? (names.get(code) ?? code) : null);
  return typeof name === "string" ? name : o.activityId ? "비교과 활동" : null;
}
function toTerms(terms: unknown, names: Map<string, string>): TermView[] {
  const entries: [string, unknown][] = Array.isArray(terms)
    ? terms.map((t) => [String((t as Record<string, unknown>)?.term ?? ""), t])
    : terms && typeof terms === "object"
      ? Object.entries(terms as Record<string, unknown>)
      : [];
  return entries
    .map(([term, value]) => {
      const v = value as Record<string, unknown> | unknown[] | null;
      const list = Array.isArray(v) ? v : ((v?.todos ?? v?.items ?? v?.courses ?? []) as unknown[]);
      return { term, items: (Array.isArray(list) ? list : []).map((item) => itemName(item, names)).filter((x): x is string => !!x) };
    })
    .sort((a, b) => a.term.localeCompare(b.term));
}

export function SeniorRoadmaps() {
  const router = useRouter();
  const params = useSearchParams();
  const me = useMe();
  const { jobs } = useJobs();
  const [jobId, setJobId] = useState(params.get("job") ?? "");
  const [majorOnly, setMajorOnly] = useState(false);
  const major = me.data?.profile?.majorId;
  const query = new URLSearchParams({ pageSize: "50" });
  if (jobId) query.set("jobId", jobId);
  if (majorOnly && major) query.set("major", major);
  const list = useApi<{ items: PublicSummary[]; total: number }>(`/api/public-roadmaps?${query}`);
  const items = list.data?.items ?? [];
  const [selected, setSelected] = useState("");
  const roadmapId = items.find((r) => r.id === selected)?.id ?? items[0]?.id ?? null;
  const detail = useApi<PublicDetail>(roadmapId ? `/api/public-roadmaps/${roadmapId}` : null);
  const roadmap = detail.data?.id === roadmapId ? detail.data : undefined;
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  // 공개 로드맵에는 과목 코드만 있어서, 과목 목록(59개)으로 이름을 찾는다.
  const page1 = useApi<{ items: { id: string; name: string }[] }>("/api/courses?pageSize=50&page=1");
  const page2 = useApi<{ items: { id: string; name: string }[] }>("/api/courses?pageSize=50&page=2");
  const courseNames = new Map([...(page1.data?.items ?? []), ...(page2.data?.items ?? [])].map((c) => [c.id, c.name]));
  const jobName = (id: string | null) => jobs.find((j) => j.id === id)?.name ?? id ?? "직무 비공개";

  async function copy() {
    if (!roadmap) return;
    setPending(true);
    setError(null);
    try {
      await api(`/api/public-roadmaps/${roadmap.id}/copy`, {
        method: "POST",
        body: roadmap.jobId ? {} : jobId ? { targetJobId: jobId } : {},
      });
      router.push(ROUTES.ROADMAP);
    } catch (e) {
      setError(toApiError(e));
      setPending(false);
    }
  }
  return (
    <AdvisorShell
      title="선배 로드맵"
      description="공개된 선배 계획을 목표 직무와 전공으로 찾아봅니다."
      activeHref={ROUTES.SENIOR_ROADMAPS}
    >
      <div className="advisor-grid advisor-grid-senior">
        <Card title="공개 로드맵 찾기">
          <Field label="목표 직무" htmlFor="senior-job">
            <select id="senior-job" className="advisor-input" value={jobId} onChange={(e) => setJobId(e.target.value)}>
              <option value="">모든 직무</option>
              {jobs
                .filter((j) => j.id !== "test-job")
                .map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.name}
                  </option>
                ))}
            </select>
          </Field>
          {major && (
            <div className="advisor-row" role="group" aria-label="전공 필터">
              <button
                className={`advisor-tab advisor-tab-soft ${majorOnly ? "is-active" : ""}`}
                onClick={() => setMajorOnly(true)}
                aria-pressed={majorOnly}
              >
                {majorName(major)}
              </button>
              <button
                className={`advisor-tab advisor-tab-soft ${!majorOnly ? "is-active" : ""}`}
                onClick={() => setMajorOnly(false)}
                aria-pressed={!majorOnly}
              >
                모든 전공
              </button>
            </div>
          )}
          <ApiGate loading={list.loading && !list.data} error={list.error} onRetry={list.reload} variant="search">
            <p className="advisor-caption" role="status">
              공개 로드맵 {list.data?.total ?? 0}건
            </p>
            {items.map((item) => (
              <button
                key={item.id}
                className={`advisor-result ${roadmapId === item.id ? "is-selected" : ""}`}
                onClick={() => setSelected(item.id)}
                aria-pressed={roadmapId === item.id}
              >
                <strong>{item.title ?? "제목 비공개"}</strong>
                <span className="advisor-caption">
                  {item.majorId ? majorName(item.majorId) : "전공 비공개"} · {jobName(item.jobId)}
                </span>
              </button>
            ))}
            {!items.length && (
              <EmptyState>
                조건에 맞는 공개 로드맵이 없어요. 직무나 전공 필터를 바꿔 보세요. 내 로드맵을 공유 설정에서 공개하면 여기에 나타납니다.
              </EmptyState>
            )}
          </ApiGate>
        </Card>
        {roadmapId ? (
          <Card title={roadmap?.title ?? "로드맵 미리보기"}>
            <ApiGate loading={!roadmap && !detail.error} error={detail.error} onRetry={detail.reload}>
              {roadmap && (
                <>
                  <p className="advisor-caption">{jobName(roadmap.jobId)}</p>
                  <div>
                    {toTerms(roadmap.terms, courseNames).map((t) => (
                      <div className="advisor-list-item" key={t.term}>
                        <strong>{/^\d{4}-[12]$/.test(t.term) ? termLabel(t.term) : t.term}</strong>
                        <p className="advisor-caption">{t.items.length ? t.items.join(" · ") : "공개된 항목이 없습니다."}</p>
                      </div>
                    ))}
                  </div>
                  <div className="advisor-inset">
                    <strong>내 계획에 가져오기</strong>
                    <p className="advisor-caption">
                      선택한 로드맵을 새 로드맵으로 복사합니다. 기존 로드맵은 그대로 남고, 복사본은 비공개로 시작합니다.
                    </p>
                  </div>
                  {error && <ApiErrorNotice error={error} />}
                  <div>
                    <Button onClick={copy} disabled={pending}>
                      {pending ? "복사 중…" : "내 로드맵으로 복사"}
                    </Button>
                  </div>
                </>
              )}
            </ApiGate>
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
