"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AdvisorShell } from "@/components/layout/AdvisorShell";
import { ApiErrorNotice, ApiGate } from "@/components/layout/ApiState";
import { BugiLoading } from "@/components/loading/BugiLoading";
import {
  Button,
  ButtonLink,
  Card,
  Checkbox,
  EmptyState,
  Field,
  Notice,
  SearchInput,
  SegmentedControl,
  Select,
} from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import { api, toApiError, useApi, type ApiError } from "@/lib/client/api";
import {
  termCredits,
  termLabel,
  useCurrentRoadmap,
  useJobs,
  type RoadmapDetail,
} from "@/lib/client/data";

type Item = {
  id: string;
  name: string;
  credits: number;
  recommended?: boolean;
  reason?: string | null;
  track?: { id: string; name: string } | null;
  targetGrade?: number | null;
  evidence?: string;
  evidenceWeek?: number | null;
};
type CourseList = {
  items: {
    id: string;
    name: string;
    credits: number;
    offering?: string;
    track: { id: string; name: string } | null;
    targetGrade: number | null;
  }[];
  total: number;
};
type Recommend = {
  recommendations: {
    courseId: string;
    name: string | null;
    credits: number | null;
    score: number;
    reason: string | null;
    track: { id: string; name: string } | null;
    targetGrade: number | null;
    evidence: string[];
    evidenceSource: { title: string; week: number | null };
  }[];
};
type CourseDetail = {
  id: string;
  name: string;
  credits: number;
  overview: string | null;
  offerings: { term: string; confirmed: boolean }[];
  pdf: { title: string; url: string } | null;
  prerequisites: { id: string; name: string; kind: "required" | "recommended" }[];
  prerequisiteNote: string | null;
  weeklyPlan: { week: number; content: string }[];
};

export function CourseSearch() {
  const current = useCurrentRoadmap();
  return (
    <AdvisorShell
      title="과목 검색과 추천"
      description="목표 직무와 강의계획서를 바탕으로 학기에 담을 과목을 찾습니다."
      actions={<ButtonLink href={ROUTES.ROADMAP}>로드맵으로</ButtonLink>}
    >
      <ApiGate loading={current.loading && !current.roadmap} error={current.error} onRetry={current.reload}>
        {current.empty ? (
          <EmptyState>
            먼저 <a className="advisor-text-link" href={ROUTES.CAREER_SETUP}>로드맵을 만들어</a> 주세요.
          </EmptyState>
        ) : (
          current.roadmap && <Search roadmap={current.roadmap} />
        )}
      </ApiGate>
    </AdvisorShell>
  );
}

function useDebounced(value: string, ms = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}

function Search({ roadmap }: { roadmap: RoadmapDetail }) {
  const router = useRouter();
  const params = useSearchParams();
  const { jobs } = useJobs();
  const job = jobs.find((j) => j.id === roadmap.jobId);
  const defaultTerm = roadmap.terms.some((s) => s.term === params.get("term"))
    ? params.get("term")!
    : (roadmap.terms[0]?.term ?? "2027-1");
  const [term, setTerm] = useState(defaultTerm);
  const semester = roadmap.terms.find((s) => s.term === term);
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounced(query.trim());
  const [mode, setMode] = useState("recommended");
  const [offered, setOffered] = useState(params.get("offered") !== "0");
  const [selected, setSelected] = useState<Item[]>([]);
  const [focused, setFocused] = useState("");
  const [excerptOpen, setExcerptOpen] = useState(false);
  const [overviewOpen, setOverviewOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiError | string | null>(null);
  const plannedIds = [
    ...new Set(roadmap.terms.flatMap((s) => s.todos.filter((t) => t.type === "course").map((t) => t.courseId!))),
  ].sort();
  const planned = new Set(plannedIds);

  // 추천: 직무 기준 강의계획서 벡터 검색(이미 담은 과목 제외)
  const [rec, setRec] = useState<{ key: string; data?: Recommend; error?: ApiError } | null>(null);
  const recTerm = offered ? term : "";
  const recKey = `${roadmap.jobId}|${recTerm}|${plannedIds.join(",")}`;
  useEffect(() => {
    if (mode !== "recommended") return;
    let alive = true;
    const excludeCourseIds = recKey.split("|")[2] ? recKey.split("|")[2].split(",") : [];
    api<Recommend>("/api/courses/recommend", {
      method: "POST",
      body: {
        jobId: roadmap.jobId,
        term: recTerm || undefined,
        excludeCourseIds,
        topK: 10,
      },
      timeoutMs: 40000,
    }).then(
      (data) => alive && setRec({ key: recKey, data }),
      (e) => alive && setRec({ key: recKey, error: toApiError(e) }),
    );
    return () => {
      alive = false;
    };
  }, [mode, recKey, recTerm, roadmap.jobId]);
  const recLoading = mode === "recommended" && rec?.key !== recKey;

  const listParams = new URLSearchParams({ pageSize: "50" });
  if (debouncedQuery) listParams.set("q", debouncedQuery);
  if (offered) listParams.set("term", term);
  const list = useApi<CourseList>(mode === "all" ? `/api/courses?${listParams}` : null);

  const results: Item[] =
    mode === "recommended"
      ? (rec?.key === recKey ? (rec.data?.recommendations ?? []) : [])
          .filter((r) => (r.name ?? "").toLowerCase().includes(query.trim().toLowerCase()))
          .map((r) => ({
            id: r.courseId,
            name: r.name ?? r.courseId,
            credits: r.credits ?? 0,
            recommended: true,
            reason: r.reason,
            track: r.track,
            targetGrade: r.targetGrade,
            evidence: r.evidence[0],
            evidenceWeek: r.evidenceSource.week,
          }))
      : (list.data?.items ?? []).map((c) => ({ id: c.id, name: c.name, credits: c.credits, track: c.track, targetGrade: c.targetGrade }));
  const course = results.find((item) => item.id === focused) ?? results[0];
  const detail = useApi<CourseDetail>(course ? `/api/courses/${course.id}` : null);
  const courseDetail = detail.data?.id === course?.id ? detail.data : undefined;
  const currentCredits = semester ? termCredits(semester) : 0;
  const afterCredits = currentCredits + selected.reduce((sum, c) => sum + c.credits, 0);

  function toggle(item: Item, checked: boolean) {
    setSelected((current) =>
      checked ? [...current.filter((c) => c.id !== item.id), item] : current.filter((c) => c.id !== item.id),
    );
    setFocused(item.id);
    setExcerptOpen(false);
    setOverviewOpen(false);
    setError(null);
  }
  async function addCourses() {
    if (!semester || !selected.length) {
      setError("학기와 담을 과목을 선택해 주세요.");
      return;
    }
    const duplicate = selected.find((c) => planned.has(c.id));
    if (duplicate) {
      setError(`이미 로드맵에 담겨 있는 과목입니다: ${duplicate.name}. 선택을 해제해 주세요.`);
      return;
    }
    setPending(true);
    setError(null);
    try {
      await api(`/api/roadmaps/${roadmap.id}/todos`, {
        method: "POST",
        body: { term, courseIds: selected.map((c) => c.id) },
      });
      router.push(`${ROUTES.ROADMAP}?term=${term}&added=1`);
    } catch (e) {
      setError(toApiError(e));
      setPending(false);
    }
  }

  const evidenceWeek = course?.evidenceWeek ?? null;
  const weekly = courseDetail?.weeklyPlan.find((w) => w.week === evidenceWeek);
  return (
    <>
      <p className="advisor-caption">
        {job?.name ?? roadmap.jobId} · {termLabel(term)}에 담을 과목
      </p>
      <div className="advisor-grid advisor-grid-courses">
        <Card title="과목 목록">
          <Field label="과목 검색" htmlFor="course-query">
            <SearchInput
              id="course-query"
              placeholder="과목명 또는 학습 주제로 검색"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </Field>
          <SegmentedControl
            label="과목 목록 종류"
            value={mode}
            onChange={setMode}
            options={[
              { value: "recommended", label: "추천 과목" },
              { value: "all", label: "전체 개설 과목" },
            ]}
          />
          <Checkbox checked={offered} onChange={setOffered}>
            {termLabel(term)} 개설 과목만
          </Checkbox>
          <hr className="advisor-divider" />
          <h3 className="advisor-strong">담을 과목 선택</h3>
          <div className="advisor-stack advisor-stack-tight" aria-label="과목 검색 결과">
            {recLoading ? (
              <BugiLoading variant="read" title="강의계획서에서 맞는 과목을 찾고 있어요" layout="inline" />
            ) : mode === "recommended" && rec?.error ? (
              <ApiErrorNotice error={rec.error} />
            ) : mode === "all" && list.error ? (
              <ApiErrorNotice error={list.error} onRetry={list.reload} />
            ) : mode === "all" && list.loading && !list.data ? (
              <BugiLoading variant="search" layout="inline" />
            ) : (
              <>
                {results.map((item) => {
                  const isSelected = selected.some((c) => c.id === item.id);
                  return (
                    <div className={`advisor-result ${isSelected ? "is-selected" : ""}`} key={item.id}>
                      <Checkbox checked={isSelected} onChange={(checked) => toggle(item, checked)}>
                        {item.name} · {item.credits}학점
                      </Checkbox>
                      <p className="advisor-caption">
                        <button type="button" className="advisor-text-link" onClick={() => setFocused(item.id)}>
                          자세히
                        </button>
                        {item.track ? ` · ${item.track.name}` : " · 공통"}
                        {item.targetGrade ? ` · ${item.targetGrade}학년 대상` : ""}
                        {item.evidence ? " · 강의계획서 근거 있음" : ""}
                        {planned.has(item.id) ? " · 이미 담은 과목" : isSelected ? " · 선택 중" : ""}
                      </p>
                    </div>
                  );
                })}
                {!results.length && <EmptyState>검색 결과가 없어요. 검색어나 필터를 바꿔 보세요.</EmptyState>}
                {mode === "all" && list.data && list.data.total > list.data.items.length && (
                  <p className="advisor-caption">
                    {list.data.total}개 중 {list.data.items.length}개를 표시합니다. 검색어로 좁혀 보세요.
                  </p>
                )}
              </>
            )}
          </div>
        </Card>
        <Card title="추천 근거">
          {course ? (
            <>
              <div>
                <h3 className="advisor-strong">{course.name}</h3>
                <p className="advisor-caption">
                  {course.id} · {course.credits}학점
                  {courseDetail?.offerings.length
                    ? ` · 개설 자료 ${courseDetail.offerings.map((o) => termLabel(o.term)).join(", ")}`
                    : ""}
                </p>
                {courseDetail && (courseDetail.prerequisites.length > 0 || courseDetail.prerequisiteNote) && (
                  <p className="advisor-caption">
                    선수과목:{" "}
                    {courseDetail.prerequisites.length
                      ? courseDetail.prerequisites
                          .map((p) => `${p.name}${p.kind === "required" ? "(필수)" : ""}${planned.has(p.id) ? " ✓" : ""}`)
                          .join(", ")
                      : courseDetail.prerequisiteNote}
                  </p>
                )}
              </div>
              {course.reason && (
                <div className="advisor-inset">
                  <h3 className="advisor-card-title">추천 이유</h3>
                  <p className="advisor-body">{course.reason}</p>
                </div>
              )}
              <div>
                <p className={`advisor-body${overviewOpen ? "" : " line-clamp-3"}`}>
                  {courseDetail?.overview ?? (detail.loading ? "과목 정보를 불러오고 있어요…" : "과목 개요가 없습니다.")}
                </p>
                {courseDetail?.overview && courseDetail.overview.length > 120 && (
                  <button
                    type="button"
                    className="advisor-caption underline"
                    onClick={() => setOverviewOpen(!overviewOpen)}
                    aria-expanded={overviewOpen}
                  >
                    과목 개요 {overviewOpen ? "접기" : "더 보기"}
                  </button>
                )}
              </div>
              {course.evidence ? (
                <>
                  {!excerptOpen && (
                    <div className="advisor-inset">
                      <h3 className="advisor-card-title">강의계획서에서 확인한 내용</h3>
                      <strong>{evidenceWeek ? `${evidenceWeek}주차 수업계획` : "강의계획서 내용"}</strong>
                      <p className="advisor-caption">{course.evidence}</p>
                    </div>
                  )}
                  {weekly && (
                    <div>
                      <Button
                        variant="secondary"
                        onClick={() => setExcerptOpen(!excerptOpen)}
                        aria-expanded={excerptOpen}
                        aria-controls="syllabus-excerpt"
                      >
                        강의계획서 발췌 {excerptOpen ? "접기" : "보기"}
                      </Button>
                    </div>
                  )}
                  {excerptOpen && weekly && (
                    <div className="advisor-inset advisor-inset-blue" id="syllabus-excerpt">
                      <strong>{course.name} 강의계획서</strong>
                      <p className="advisor-body">{weekly.week}주차</p>
                      <p className="advisor-body">{weekly.content}</p>
                    </div>
                  )}
                </>
              ) : (
                <div className="advisor-inset">
                  <strong>추천 근거 없음</strong>
                  <p className="advisor-caption">전체 목록에서 고른 과목입니다. 과목명, 학점, 개설 학기를 확인해 주세요.</p>
                </div>
              )}
              {courseDetail?.pdf && (
                <p className="advisor-caption">
                  <a className="advisor-text-link" href={courseDetail.pdf.url} target="_blank" rel="noopener noreferrer">
                    강의계획서 PDF 열기
                  </a>
                </p>
              )}
            </>
          ) : (
            <EmptyState>표시할 과목이 없습니다.</EmptyState>
          )}
          <hr className="advisor-divider" />
          <Field label="담을 학기" htmlFor="course-term">
            <Select
              id="course-term"
              value={term}
              onChange={(e) => {
                setTerm(e.target.value);
                setError(null);
              }}
            >
              {roadmap.terms.map((s) => (
                <option key={s.term} value={s.term}>
                  {termLabel(s.term)}
                </option>
              ))}
            </Select>
          </Field>
          <p className="advisor-body">
            {termLabel(term)} · 현재 {currentCredits}학점 → 추가 후 {afterCredits} / {semester?.creditLimit ?? "-"}학점
          </p>
          {typeof error === "string" ? <Notice error>{error}</Notice> : error && <ApiErrorNotice error={error} />}
          <div>
            <Button onClick={addCourses} disabled={!selected.length || !semester || pending}>
              {pending ? "담는 중…" : `선택한 ${selected.length}과목 학기에 담기`}
            </Button>
          </div>
        </Card>
      </div>
    </>
  );
}
