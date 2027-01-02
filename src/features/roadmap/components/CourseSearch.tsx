"use client";
import { offeringStatus } from "@/lib/terms";

import { useState } from "react";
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
  COURSES,
  courseById,
  termLabel,
  semesterCredits,
} from "../model/prototype-data";
import { catalogMajor } from "../model/course-mock";
import { mockProgress } from "../model/graduation";
import { usePrototype, savePrototype } from "../model/prototype-store";

export function CourseSearch() {
  const params = useSearchParams();
  return <CourseSearchForm key={params.toString()} />;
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
  const { requirements } = mockProgress(state);
  function isNeeded(category: string) {
    return requirements.some(
      (row) =>
        !row.satisfied &&
        ((category === "전필" && row.category === "major_required") ||
          (category === "전선" && row.category === "major_elective")),
    );
  }
  const results = COURSES.filter(
    (c) =>
      (mode !== "recommended" || c.recommended) &&
      (!offered || offeringStatus(c.offerings, selectedTerm) !== "none") &&
      `${c.name} ${c.description ?? ""} ${c.evidence?.excerpt ?? ""}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  ).sort((a, b) => {
    const priority = needed
      ? Number(isNeeded(b.category)) - Number(isNeeded(a.category))
      : 0;
    return priority || (b.score ?? 0) - (a.score ?? 0);
  });
  const course = results.find((item) => item.id === focused) ?? results[0];
  const planned = new Set(
    state.semesters.flatMap((s) => s.courses.map((c) => c.courseId)),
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
  function addCourses() {
    if (!semester || !selected.length) {
      setError("학기와 담을 과목을 선택해 주세요.");
      return;
    }
    const duplicate = selectedCourses.find((c) => planned.has(c.id));
    if (duplicate) {
      setError(
        `이미 로드맵에 담겨 있는 과목입니다: ${duplicate.name}. 중복 과목을 선택 해제해 주세요.`,
      );
      return;
    }
    const unavailable = selectedCourses.find(
      (c) => offeringStatus(c.offerings, selectedTerm) === "none",
    );
    if (unavailable) {
      setError(
        `${unavailable.name}의 선택 학기 개설 정보를 확인할 수 없습니다. 다른 과목이나 학기를 선택해 주세요.`,
      );
      return;
    }
    if (afterCredits > semester.creditLimit) {
      setError(
        `현재 ${currentCredits}학점 → 추가 후 ${afterCredits}학점으로, 상한 ${semester.creditLimit}학점을 넘습니다.`,
      );
      return;
    }
    const saved = savePrototype((current) => ({
      ...current,
      semesters: current.semesters.map((s) =>
        s.id === selectedTerm
          ? {
              ...s,
              courses: [
                ...s.courses,
                ...selected.map((courseId) => ({
                  courseId,
                  status: "planned" as const,
                })),
              ],
            }
          : s,
      ),
    }));
    if (!saved) {
      setError(
        "과목을 저장하지 못했습니다. 브라우저의 저장 공간 설정을 확인하고 다시 시도해 주세요.",
      );
      return;
    }
    setSelected([]);
    setError("");
    const params = new URLSearchParams({ term: selectedTerm });
    selected.forEach((id) => params.append("added", id));
    router.push(`${ROUTES.ROADMAP}?${params}`);
  }

  return (
    <AdvisorShell
      title="과목 검색과 추천"
      description={`${state.settings.job || state.settings.track} · ${termLabel(selectedTerm)}에 담을 과목`}
      season="summer"
      pose={1}
      actions={<ButtonLink href={ROUTES.ROADMAP}>로드맵으로</ButtonLink>}
    >
      <div className="advisor-grid advisor-grid-courses">
        <Card title={catalogMajor.label + " 전공 과목"}>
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
                  {item.name} · {item.category} · {item.credits}학점
                </Checkbox>
                <p className="advisor-caption">
                  {item.evidence
                    ? "강의계획서 근거 있음"
                    : "강의계획서 근거 없음 · 개설 정보로 확인"}
                  {planned.has(item.id)
                    ? " · 이미 담은 과목"
                    : selected.includes(item.id)
                      ? " · 선택 중"
                      : ""}
                </p>
              </div>
            ))}
            {!results.length && (
              <EmptyState>
                검색 결과가 없어요. 검색어나 필터를 바꿔 보세요.
              </EmptyState>
            )}
          </div>
        </Card>
        <Card title="추천 근거">
          {course ? (
            <>
              <div>
                <h3 className="advisor-strong">{course.name}</h3>
                <p className="advisor-caption">
                  {course.category === "전필"
                    ? "전공필수"
                    : course.category === "전선"
                      ? "전공선택"
                      : "교양"}{" "}
                  · {course.credits}학점 ·{" "}
                  {offeringStatus(course.offerings, selectedTerm) !== "none"
                    ? termLabel(selectedTerm) +
                      (offeringStatus(course.offerings, selectedTerm) ===
                      "expected"
                        ? " 개설 예상"
                        : " 교육과정 기준")
                    : "개설 정보 없음"}
                </p>
              </div>
              <p className="advisor-body">
                {course.description ??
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
              disabled={!selected.length || !semester}
            >
              선택한 {selected.length}과목 학기에 담기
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
