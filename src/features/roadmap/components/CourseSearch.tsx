"use client";
import { offeringStatus } from "@/lib/terms";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AdvisorShell } from "@/components/layout/AdvisorShell";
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
import {
  CATEGORY_LABELS,
  categoryFromCode,
  courseById,
  rememberCourse,
  termLabel,
  semesterCredits,
  type PreviewCourse,
} from "../model/prototype-data";
import { useProgress } from "../model/graduation";
import { roadmapActions, usePrototype } from "../model/prototype-store";
import { api, toApiError, useApi } from "@/lib/client/api";
import { RoadmapGate } from "./RoadmapGate";

type Offer = "listed" | "expected" | "none";
type Row = PreviewCourse & { offering: Offer };
interface ApiCourse {
  id: string;
  name: string;
  credits: number;
  creditCategory: string | null;
  offerings: { term: string; confirmed: boolean }[];
  offering?: Offer;
}
interface ApiRecommendation {
  courseId: string;
  name: string | null;
  credits: number | null;
  reason: string | null;
  creditCategory: string | null;
  offering?: Offer;
  evidence: string[];
  evidenceSource: { title: string; week: number | null; topic: string | null };
  matchedRequirementIds: string[];
}

/** 추천 과목: POST /api/courses/recommend (직무·학기·부족한 이수구분 우선이 바뀔 때만 다시 부른다) */
function useRecommendations(jobId: string | undefined, term: string, needed: boolean) {
  const key = jobId ? `${jobId}|${term}|${needed}` : null;
  const [state, setState] = useState<{ key: string | null; rows?: Row[]; error?: string }>({ key: null });
  useEffect(() => {
    if (!key || !jobId) return;
    let alive = true;
    api<{ recommendations: ApiRecommendation[] }>("/api/courses/recommend", {
      method: "POST",
      body: { jobId, term, topK: 10, prioritizeUnmet: needed },
      timeoutMs: 60000,
    }).then(
      (result) => {
        if (!alive) return;
        const rows = result.recommendations.map((r) => ({
          ...rememberCourse({
            id: r.courseId,
            name: r.name ?? r.courseId,
            credits: r.credits ?? 0,
            category: categoryFromCode(r.creditCategory),
            recommended: true,
            description: r.reason ?? undefined,
            evidence: r.evidence[0]
              ? {
                  week: r.evidenceSource.week,
                  source: r.evidenceSource.title,
                  title: r.evidenceSource.topic ?? r.name ?? r.courseId,
                  excerpt: r.evidence[0],
                }
              : undefined,
          }),
          offering: r.offering ?? "listed",
        }));
        setState({ key, rows });
      },
      (error) => alive && setState({ key, error: toApiError(error).message }),
    );
    return () => {
      alive = false;
    };
  }, [key, jobId, term, needed]);
  return state.key === key ? state : { key, rows: undefined, error: undefined };
}

/** 전체 과목: GET /api/courses (검색어는 잠시 멈춘 뒤 부른다) */
function useAllCourses(query: string, term: string, offered: boolean, enabled: boolean) {
  const [debounced, setDebounced] = useState(query);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);
  const params = new URLSearchParams({ pageSize: "50" });
  if (debounced) params.set("q", debounced);
  if (offered) params.set("term", term);
  const { data, error, loading } = useApi<{ items: ApiCourse[]; total: number }>(
    enabled ? `/api/courses?${params}` : null,
  );
  const rows: Row[] | undefined = data?.items.map((c) => ({
    ...rememberCourse({
      id: c.id,
      name: c.name,
      credits: c.credits,
      category: categoryFromCode(c.creditCategory),
      offerings: c.offerings,
    }),
    offering: offeringStatus(c.offerings, term),
  }));
  return { rows, total: data?.total ?? 0, error: error?.message, loading };
}

export function CourseSearch() {
  const params = useSearchParams();
  return (
    <RoadmapGate>
      <CourseSearchForm key={params.toString()} />
    </RoadmapGate>
  );
}

function CourseSearchForm() {
  const router = useRouter();
  const params = useSearchParams();
  const state = usePrototype();
  const defaultTerm = state.semesters.some((s) => s.id === params.get("term"))
    ? params.get("term")!
    : (state.semesters[1]?.id ??
      state.semesters[0]?.id ??
      state.settings.startTerm);
  const [term, setTerm] = useState<string | null>(null);
  const selectedTerm = term ?? defaultTerm;
  const semester = state.semesters.find((s) => s.id === selectedTerm);
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState("recommended");
  const [offered, setOffered] = useState(params.get("offered") !== "0");
  const [needed, setNeeded] = useState(params.get("needed") !== "0");
  const [selection, setSelected] = useState<string[] | null>(null);
  const [focused, setFocused] = useState("");
  const [excerptOpen, setExcerptOpen] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const { requirements } = useProgress();
  const recommended = useRecommendations(
    mode === "recommended" ? state.jobId : undefined,
    selectedTerm,
    needed,
  );
  const all = useAllCourses(query, selectedTerm, offered, mode !== "recommended");
  function isNeeded(category: string) {
    return requirements.some(
      (row) =>
        !row.satisfied &&
        ((category === "전필" && row.category === "major_required") ||
          (category === "전선" && row.category === "major_elective") ||
          (category === "교양" && row.category === "general")),
    );
  }
  const keyword = query.trim().toLowerCase();
  const source = mode === "recommended" ? recommended.rows : all.rows;
  const loadError = mode === "recommended" ? recommended.error : all.error;
  const loadingList = !source && !loadError;
  const results = (source ?? [])
    .filter(
      (c) =>
        mode !== "recommended" ||
        `${c.name} ${c.description ?? ""} ${c.evidence?.excerpt ?? ""}`
          .toLowerCase()
          .includes(keyword),
    )
    .filter((c) => !offered || c.offering !== "none")
    .sort((a, b) =>
      mode === "recommended" || !needed
        ? 0
        : Number(isNeeded(b.category)) - Number(isNeeded(a.category)),
    );
  const course = results.find((item) => item.id === focused) ?? results[0];
  // 전체 과목에서 고른 과목은 상세(개요)를 불러와 설명으로 보여 준다
  const { data: detail } = useApi<{ overview: string | null }>(
    course && !course.description ? `/api/courses/${course.id}` : null,
  );
  const planned = new Set(semester?.courses.map((c) => c.courseId) ?? []);
  const plannedElsewhere = new Set(
    state.semesters
      .filter((s) => s.id !== selectedTerm)
      .flatMap((s) => s.courses.map((c) => c.courseId)),
  );
  const first = results[0];
  const selected =
    selection ??
    (first && !query && mode === "recommended" && !planned.has(first.id)
      ? [first.id]
      : []);
  const selectedCourses = selected.map(courseById);
  const currentCredits = semester ? semesterCredits(semester) : 0;
  const afterCredits =
    currentCredits + selectedCourses.reduce((sum, c) => sum + c.credits, 0);
  function toggle(id: string, checked: boolean) {
    setSelected(
      checked
        ? [...new Set([...selected, id])]
        : selected.filter((item) => item !== id),
    );
    setFocused(id);
    setExcerptOpen(false);
    setError("");
  }
  async function addCourses() {
    if (!semester || !selected.length) {
      setError("학기와 담을 과목을 선택해 주세요.");
      return;
    }
    const duplicate = selectedCourses.find((c) => planned.has(c.id));
    if (duplicate) {
      setError(
        `이미 이 학기에 담겨 있는 과목입니다: ${duplicate.name}. 중복 과목을 선택 해제해 주세요.`,
      );
      return;
    }
    if (afterCredits > semester.creditLimit) {
      setError(
        `현재 ${currentCredits}학점 → 추가 후 ${afterCredits}학점으로, 상한 ${semester.creditLimit}학점을 넘습니다.`,
      );
      return;
    }
    setPending(true);
    const result = await roadmapActions.addCourses(selectedTerm, selected);
    setPending(false);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    setSelected([]);
    setError("");
    const next = new URLSearchParams({ term: selectedTerm });
    selected.forEach((id) => next.append("added", id));
    router.push(`${ROUTES.ROADMAP}?${next}`);
  }
  const description = course?.description ?? detail?.overview ?? undefined;

  return (
    <AdvisorShell
      title="과목 검색과 추천"
      description={`${state.settings.job} · ${termLabel(selectedTerm)}에 담을 과목`}
      season="summer"
      pose={1}
      actions={<ButtonLink href={ROUTES.ROADMAP}>로드맵으로</ButtonLink>}
    >
      <div className="advisor-grid advisor-grid-courses">
        <Card title={(state.settings.major || "전공") + " 과목"}>
          <Field label="과목 검색" htmlFor="course-query">
            <SearchInput
              id="course-query"
              placeholder="과목명 또는 학습 주제로 검색"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (!selection) setSelected([]);
              }}
            />
          </Field>
          <SegmentedControl
            label="과목 목록 종류"
            value={mode}
            onChange={(value) => {
              setMode(value);
              if (!selection) setSelected([]);
            }}
            options={[
              { value: "recommended", label: "추천 과목" },
              { value: "all", label: "전체 전공 과목" },
            ]}
          />
          <Checkbox checked={offered} onChange={setOffered}>
            {termLabel(selectedTerm)} 개설 과목만
          </Checkbox>
          <Checkbox checked={needed} onChange={setNeeded}>
            졸업요건 충족에 도움이 되는 과목
          </Checkbox>
          <hr className="advisor-divider" />
          <h3 className="advisor-strong">담을 과목 선택</h3>
          <div
            className="advisor-stack advisor-stack-tight max-h-[48dvh] overflow-y-auto p-1"
            aria-label="과목 검색 결과"
          >
            {results.map((item) => (
              <div
                className={`advisor-result ${selected.includes(item.id) ? "is-selected" : ""}`}
                key={item.id}
              >
                <Checkbox
                  checked={selected.includes(item.id)}
                  onChange={(checked) => toggle(item.id, checked)}
                >
                  {item.name} · {CATEGORY_LABELS[item.category]} ·{" "}
                  {item.credits}학점
                </Checkbox>
                <p className="advisor-caption">
                  {item.evidence
                    ? "강의계획서 근거 있음"
                    : "강의계획서 근거 없음 · 개설 정보로 확인"}
                  {planned.has(item.id)
                    ? " · 이미 담은 과목"
                    : plannedElsewhere.has(item.id)
                      ? " · 다른 학기에 담음"
                      : selected.includes(item.id)
                        ? " · 선택 중"
                        : ""}
                </p>
              </div>
            ))}
            {loadingList && (
              <p className="advisor-caption" role="status">
                {mode === "recommended"
                  ? "강의계획서에서 추천 과목을 찾는 중…"
                  : "과목을 불러오는 중…"}
              </p>
            )}
            {loadError && <Notice error>{loadError}</Notice>}
            {!loadingList && !loadError && !results.length && (
              <EmptyState>
                검색 결과가 없어요. 검색어나 필터를 바꿔 보세요.
              </EmptyState>
            )}
            {mode !== "recommended" && all.total > results.length && (
              <p className="advisor-caption">
                {all.total}과목 중 {results.length}과목을 보여 줍니다. 검색어로
                좁혀 보세요.
              </p>
            )}
          </div>
        </Card>
        <Card title="추천 근거">
          {course ? (
            <>
              <div>
                <h3 className="advisor-strong">{course.name}</h3>
                <p className="advisor-caption">
                  {CATEGORY_LABELS[course.category]} · {course.credits}학점 ·{" "}
                  {course.offering !== "none"
                    ? termLabel(selectedTerm) +
                      (course.offering === "expected"
                        ? " 개설 예상"
                        : " 개설")
                    : "개설 정보 없음"}
                </p>
              </div>
              <p className="advisor-body">
                {description ??
                  "과목의 기본 정보와 개설 학기를 확인해 주세요."}
              </p>
              {course.evidence ? (
                <>
                  {!excerptOpen && (
                    <div className="advisor-inset">
                      <h3 className="advisor-card-title">
                        강의계획서에서 확인한 내용
                      </h3>
                      <strong>
                        {course.evidence.week
                          ? course.evidence.week + "주차 수업계획"
                          : "과목 개요"}{" "}
                        〈{course.evidence.title}〉
                      </strong>
                      <p className="advisor-caption">
                        자료 · {course.evidence.source}
                      </p>
                    </div>
                  )}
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
                  {excerptOpen && (
                    <div
                      className="advisor-inset advisor-inset-blue"
                      id="syllabus-excerpt"
                    >
                      <strong>{course.evidence.source}</strong>
                      <p className="advisor-body">
                        {course.evidence.week
                          ? course.evidence.week + "주차"
                          : "과목 개요"}{" "}
                        · {course.evidence.title}
                      </p>
                      <p className="advisor-body">{course.evidence.excerpt}</p>
                    </div>
                  )}
                </>
              ) : (
                <div className="advisor-inset">
                  <strong>강의계획서 근거가 부족한 경우</strong>
                  <p className="advisor-caption">
                    과목명, 이수구분, 학점, 개설 학기를 확인해 주세요. 확인된
                    근거가 없어 추천 이유를 표시하지 않습니다.
                  </p>
                </div>
              )}
            </>
          ) : (
            <EmptyState>표시할 과목이 없습니다.</EmptyState>
          )}
          <hr className="advisor-divider" />
          <Field label="담을 학기" htmlFor="course-term">
            <Select
              id="course-term"
              value={selectedTerm}
              onChange={(e) => {
                setTerm(e.target.value);
                setError("");
              }}
            >
              {state.semesters.map((s) => (
                <option key={s.id} value={s.id}>
                  {termLabel(s.id)}
                </option>
              ))}
            </Select>
          </Field>
          <p className="advisor-body">
            {termLabel(selectedTerm)} · 현재 {currentCredits}학점 → 추가 후{" "}
            {afterCredits} /{" "}
            {semester?.creditLimit ?? state.settings.creditLimit}학점
          </p>
          {error && <Notice error>{error}</Notice>}
          <div>
            <Button
              onClick={addCourses}
              disabled={!selected.length || !semester || pending}
            >
              {pending
                ? "담는 중…"
                : `선택한 ${selected.length}과목 학기에 담기`}
            </Button>
          </div>
        </Card>
      </div>
      <div className="advisor-inset">
        <strong>강의계획서 근거가 부족한 경우</strong>
        <p className="advisor-caption">
          과목명, 이수구분, 학점, 개설 학기를 표시합니다. 추천 이유는 근거를
          찾은 경우에 표시합니다.
        </p>
      </div>
    </AdvisorShell>
  );
}
