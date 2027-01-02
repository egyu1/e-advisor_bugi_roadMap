"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AdvisorShell } from "@/components/layout/AdvisorShell";
import { Button, Card, Field, Input, Notice } from "@/components/ui";
import {
  studentSummary,
  termLabel,
  type PreviewSettings,
} from "@/features/roadmap/model/prototype-data";
import {
  clearDraft,
  createRoadmap,
  currentGradeOf,
  reloadRoadmap,
  saveProfile,
  updateDraft,
  useRoadmapStore,
  type Job,
  type Major,
} from "@/features/roadmap/model/prototype-store";
import { creditLimits } from "@/features/roadmap/model/mock-data";
import { RoadmapGate } from "@/features/roadmap/components/RoadmapGate";
import { useApi } from "@/lib/client/api";
import { ROUTES } from "@/constants/routes";

interface AcademicConfig {
  currentTerm: string;
  nextTerm: string;
  selectableTerms: string[];
  admissionYears: number[];
}

export function CareerSetup() {
  return (
    <RoadmapGate allowEmpty>
      <CareerSetupLoaded />
    </RoadmapGate>
  );
}

function CareerSetupLoaded() {
  const { status, draft, data, me, jobs, majors } = useRoadmapStore();
  const { data: config } = useApi<AcademicConfig>("/api/academic-config");
  if (!config) return null;
  const profile = me?.profile ?? null;
  const base: PreviewSettings =
    status === "ready"
      ? data.settings
      : {
          job: "",
          major: majors.find((m) => m.id === profile?.majorId)?.name ?? majors[0]?.name ?? "",
          admissionYear: profile ? String(profile.admissionYear) : "",
          startTerm: config.nextTerm,
          creditLimit: 18,
        };
  const initial = draft ?? base;
  return (
    <CareerSetupForm
      key={JSON.stringify(initial)}
      initial={initial}
      config={config}
      jobs={jobs}
      majors={majors}
      hasProfile={!!profile}
      currentGrade={currentGradeOf(profile)}
    />
  );
}

function CareerSetupForm({
  initial,
  config,
  jobs,
  majors,
  hasProfile,
  currentGrade,
}: {
  initial: PreviewSettings;
  config: AcademicConfig;
  jobs: Job[];
  majors: Major[];
  hasProfile: boolean;
  currentGrade: number | null;
}) {
  const router = useRouter();
  const [settings, setSettings] = useState(initial);
  const [name, setName] = useState("");
  const [method, setMethod] = useState("new");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const job = jobs.find((item) => item.name === settings.job);
  const major = majors.find((item) => item.name === settings.major);
  // 입학년도는 졸업요건 자료가 있는 연도 + 올해·내년(신입생)까지 고를 수 있다.
  const thisYear = Number(config.currentTerm.slice(0, 4));
  const admissionYears = [
    ...new Set([...config.admissionYears, thisYear, thisYear + 1]),
  ].sort((a, b) => b - a);
  // 시작 학기: 지난 4년 ~ 앞으로 4년
  const terms = config.selectableTerms.filter(
    (term) => Math.abs(Number(term.slice(0, 4)) - thisYear) <= 4,
  );
  const set = <K extends keyof PreviewSettings>(
    key: K,
    value: PreviewSettings[K],
  ) => setSettings((current) => ({ ...current, [key]: value }));
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!job) {
      setError("목록에서 목표 직무를 선택해 주세요.");
      return;
    }
    if (!major || !/^\d{4}$/.test(settings.admissionYear)) {
      setError("전공과 입학년도를 선택해 주세요.");
      return;
    }
    if (!hasProfile && !name.trim()) {
      setError("이름(또는 별명)을 입력해 주세요.");
      return;
    }
    setPending(true);
    setError("");
    const saved = await saveProfile({
      ...(hasProfile ? {} : { name: name.trim() }),
      majorId: major.id,
      admissionYear: Number(settings.admissionYear),
    });
    if (!saved.ok) {
      setPending(false);
      setError(saved.error.message);
      return;
    }
    if (method === "senior") {
      updateDraft(() => settings);
      await reloadRoadmap();
      router.push(ROUTES.SENIOR_ROADMAPS);
      return;
    }
    const created = await createRoadmap({
      title: `나의 ${job.name} 로드맵`,
      jobId: job.id,
      startTerm: settings.startTerm,
      creditLimit: settings.creditLimit,
    });
    setPending(false);
    if (!created.ok) {
      setError(created.error.message);
      return;
    }
    clearDraft();
    router.push(ROUTES.ROADMAP);
  }
  return (
    <AdvisorShell
      title="진로와 학업 조건"
      description="목표 직무를 고르고 계획을 시작할 학기와 적용할 졸업요건을 확인합니다."
      studentSummary={studentSummary(settings, currentGrade)}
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
                {jobs.map((item) => (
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
              {!hasProfile && (
                <Field label="이름(별명)" htmlFor="career-name">
                  <Input
                    id="career-name"
                    value={name}
                    maxLength={50}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="포트폴리오에 표시할 이름"
                  />
                </Field>
              )}
              <Field label="전공" htmlFor="career-major">
                <select
                  id="career-major"
                  className="advisor-input"
                  value={settings.major}
                  onChange={(e) => set("major", e.target.value)}
                >
                  {majors.map((item) => (
                    <option key={item.id}>{item.name}</option>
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
                      {settings.admissionYear &&
                        Number(term.slice(0, 4)) >=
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
                  <option value="" disabled>
                    입학년도를 선택해 주세요
                  </option>
                  {admissionYears.map((year) => (
                    <option key={year} value={String(year)}>
                      {year}학번 졸업요건
                      {config.admissionYears.includes(year)
                        ? ""
                        : " (자료 준비 중)"}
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
          <Button type="submit" className="advisor-button-full" disabled={pending}>
            {pending
              ? "저장 중…"
              : method === "senior"
                ? "선배 로드맵 둘러보기"
                : "로드맵 만들기"}
          </Button>
          <p className="advisor-caption">
            새 계획을 만들면 그 계획이 대표 로드맵이 됩니다. 이전 로드맵은
            지워지지 않아요.
          </p>
        </Card>
      </form>
    </AdvisorShell>
  );
}
