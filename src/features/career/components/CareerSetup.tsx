"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AdvisorShell } from "@/components/layout/AdvisorShell";
import { Button, Card, Field, Notice } from "@/components/ui";
import {
  INITIAL_STATE,
  studentSummary,
  termLabel,
  nextTerm,
  type PreviewSettings,
} from "@/features/roadmap/model/prototype-data";
import {
  usePrototype,
  updatePrototype,
  savePrototype,
} from "@/features/roadmap/model/prototype-store";
import {
  admissionYears,
  creditLimits,
  jobsResponse,
  majors,
  terms,
} from "@/features/roadmap/model/mock-data";
import { ROUTES } from "@/constants/routes";

export function CareerSetup() {
  const state = usePrototype();
  return (
    <CareerSetupForm
      key={JSON.stringify(state.settings)}
      initial={state.settings}
    />
  );
}

function CareerSetupForm({ initial }: { initial: PreviewSettings }) {
  const router = useRouter();
  const [settings, setSettings] = useState(initial);
  const [method, setMethod] = useState("new");
  const [error, setError] = useState("");
  const job = jobsResponse.items.find((item) => item.name === settings.job);
  const set = <K extends keyof PreviewSettings>(
    key: K,
    value: PreviewSettings[K],
  ) => setSettings((current) => ({ ...current, [key]: value }));
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!job) {
      setError("목록에서 목표 직무를 선택해 주세요.");
      return;
    }
    if (method === "senior") {
      updatePrototype((current) => ({ ...current, settings }));
      router.push(ROUTES.SENIOR_ROADMAPS);
      return;
    }
    // Starting a new plan creates empty semesters; the initial sample is never
    // presented as a plan the user created themselves.
    const saved = savePrototype((current) => ({
      ...current,
      settings,
      title: `나의 ${settings.job} 로드맵`,
      share: { ...INITIAL_STATE.share },
      semesters: [
        settings.startTerm,
        nextTerm(settings.startTerm),
        nextTerm(nextTerm(settings.startTerm)),
      ].map((id) => ({
        id,
        creditLimit: settings.creditLimit,
        memo: "",
        courses: [],
      })),
    }));
    if (!saved) {
      setError(
        "브라우저에 저장하지 못했습니다. 저장 공간 설정을 확인하고 다시 시도해 주세요.",
      );
      return;
    }
    router.push(ROUTES.ROADMAP);
  }
  return (
    <AdvisorShell
      title="진로와 학업 조건"
      description="목표 직무를 고르고 계획을 시작할 학기와 적용할 졸업요건을 확인합니다."
      studentSummary={studentSummary(settings)}
    >
      <form className="advisor-grid advisor-grid-career" onSubmit={submit}>
        <div className="advisor-stack">
          <Card title="목표 직무" className="advisor-card-large">
            <Field label="직무 검색" htmlFor="career-job">
              <input
                id="career-job"
                className="advisor-input"
                list="career-jobs"
                value={settings.job}
                onChange={(e) => set("job", e.target.value)}
                placeholder="목표 직무를 검색해 주세요"
                required
              />
              <datalist id="career-jobs">
                {jobsResponse.items.map((item) => (
                  <option key={item.id} value={item.name} />
                ))}
              </datalist>
            </Field>
            <div className="advisor-inset">
              <h3 className="advisor-card-title">
                {job?.name ?? "목표 직무를 선택해 주세요"}
              </h3>
              <p className="advisor-body">
                {job?.description ??
                  "직무 검색에 입력한 뒤 목록에서 직무를 선택할 수 있습니다."}
              </p>
            </div>
            <p className="advisor-caption">
              목표 직무를 선택하면 관련 과목과 비교과 활동을 추천합니다.
            </p>
          </Card>
          <Card title="학업 조건" className="advisor-card-large">
            <div className="advisor-field-grid">
              <Field label="전공" htmlFor="career-major">
                <select
                  id="career-major"
                  className="advisor-input"
                  value={settings.major}
                  onChange={(e) => set("major", e.target.value)}
                >
                  {majors.map((major) => (
                    <option key={major.id}>{major.name}</option>
                  ))}
                </select>
              </Field>
              <Field label="시작 학기" htmlFor="career-term">
                <select
                  id="career-term"
                  className="advisor-input"
                  value={settings.startTerm}
                  onChange={(e) => set("startTerm", e.target.value)}
                >
                  {terms.map((term) => (
                    <option key={term} value={term}>
                      {termLabel(term)}
                      {Number(term.slice(0, 4)) >=
                        Number(settings.admissionYear) &&
                        ` · ${Number(term.slice(0, 4)) - Number(settings.admissionYear) + 1}학년`}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="입학년도 · 적용 졸업요건" htmlFor="career-year">
                <select
                  id="career-year"
                  className="advisor-input"
                  value={settings.admissionYear}
                  onChange={(e) => set("admissionYear", e.target.value)}
                >
                  {admissionYears.map((year) => (
                    <option key={year} value={year}>
                      {year}학번 졸업요건
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="시작 학기 학점 상한" htmlFor="career-limit">
                <select
                  id="career-limit"
                  className="advisor-input"
                  value={settings.creditLimit}
                  onChange={(e) => set("creditLimit", Number(e.target.value))}
                >
                  {creditLimits.map((limit) => (
                    <option key={limit} value={limit}>
                      {limit}학점
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </Card>
        </div>
        <Card title="계획 시작 방법" className="advisor-card-large">
          <div
            className="advisor-stack advisor-stack-tight"
            role="radiogroup"
            aria-label="계획 시작 방법"
          >
            <label
              className={`advisor-choice ${method === "new" ? "is-selected" : ""}`}
            >
              <strong>새 계획</strong>
              <span>
                <input
                  className="advisor-radio"
                  type="radio"
                  name="plan-method"
                  value="new"
                  checked={method === "new"}
                  onChange={() => setMethod("new")}
                />
                빈 학기별 계획으로 시작
              </span>
            </label>
            <label
              className={`advisor-choice ${method === "senior" ? "is-selected" : ""}`}
            >
              <strong>선배 로드맵 참고</strong>
              <span>
                <input
                  className="advisor-radio"
                  type="radio"
                  name="plan-method"
                  value="senior"
                  checked={method === "senior"}
                  onChange={() => setMethod("senior")}
                />
                공개 로드맵을 둘러본 뒤 복사
              </span>
            </label>
          </div>
          {error && <Notice error>{error}</Notice>}
          <Button type="submit" className="advisor-button-full">
            {method === "senior" ? "선배 로드맵 둘러보기" : "로드맵 만들기"}
          </Button>
          <p className="advisor-caption">
            새 계획을 만들면 현재 미리보기 계획을 바꿉니다.
          </p>
        </Card>
      </form>
    </AdvisorShell>
  );
}
