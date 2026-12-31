"use client";

import { useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AdvisorShell } from "@/components/layout/AdvisorShell";
import { ApiErrorNotice, ApiGate } from "@/components/layout/ApiState";
import { Button, ButtonLink, Card, Field, Notice } from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import { api, toApiError, type ApiError } from "@/lib/client/api";
import { nextTerm, termLabel, useJobs, useMe, type Job, type Me } from "@/lib/client/data";
import { admissionYears, creditLimits, majors, terms } from "@/features/roadmap/model/mock-data";
import { majorName } from "@/features/auth/components/ProfileStart";

export function CareerSetup() {
  const me = useMe();
  const { jobs, loading, error, reload } = useJobs();
  const jobParam = useSearchParams().get("job");
  return (
    <AdvisorShell
      title="진로와 학업 조건"
      description="목표 직무를 고르고 계획을 시작할 학기와 적용할 졸업요건을 확인합니다."
    >
      <ApiGate
        loading={(me.loading && !me.data) || (loading && !jobs.length)}
        error={me.error ?? error}
        onRetry={() => {
          me.reload();
          reload();
        }}
        title="학업 조건을 불러오고 있어요"
      >
        {me.data && !me.data.profile ? (
          <div className="advisor-stack advisor-stack-tight">
            <Notice error>먼저 내 정보(전공, 입학년도)를 입력해 주세요.</Notice>
            <div>
              <ButtonLink variant="primary" href={ROUTES.PROFILE}>
                내 정보 입력하기
              </ButtonLink>
            </div>
          </div>
        ) : (
          me.data && (
            <CareerSetupForm
              me={me.data}
              jobs={jobs.filter((job) => job.id !== "test-job")}
              initialJobId={jobParam}
            />
          )
        )}
      </ApiGate>
    </AdvisorShell>
  );
}

function CareerSetupForm({ me, jobs, initialJobId }: { me: Me; jobs: Job[]; initialJobId: string | null }) {
  const router = useRouter();
  const profile = me.profile!;
  const [jobText, setJobText] = useState(jobs.find((j) => j.id === initialJobId)?.name ?? "");
  const [majorId, setMajorId] = useState(profile.majorId);
  const [admissionYear, setAdmissionYear] = useState(String(profile.admissionYear));
  const [startTerm, setStartTerm] = useState(terms[0]);
  const [creditLimit, setCreditLimit] = useState(18);
  const [method, setMethod] = useState("new");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiError | string | null>(null);
  const job = jobs.find((item) => item.name === jobText.trim());

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!job) {
      setError("목록에서 목표 직무를 선택해 주세요.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      if (majorId !== profile.majorId || Number(admissionYear) !== profile.admissionYear) {
        await api("/api/me", {
          method: "POST",
          body: { ...profile, majorId, admissionYear: Number(admissionYear) },
        });
      }
      if (method === "senior") {
        router.push(`${ROUTES.SENIOR_ROADMAPS}?job=${encodeURIComponent(job.id)}`);
        return;
      }
      // 새 계획은 시작 학기부터 3개 학기로 만든다. 학기는 로드맵에서 더 추가할 수 있다.
      await api("/api/roadmaps", {
        method: "POST",
        body: {
          title: `나의 ${job.name} 로드맵`,
          jobId: job.id,
          startTerm,
          endTerm: nextTerm(nextTerm(startTerm)),
          creditLimit,
        },
      });
      router.push(ROUTES.ROADMAP);
    } catch (e) {
      setError(toApiError(e));
      setPending(false);
    }
  }
  return (
    <form className="advisor-grid advisor-grid-career" onSubmit={submit}>
      <div className="advisor-stack">
        <Card title="목표 직무" className="advisor-card-large">
          <Field label="직무 검색" htmlFor="career-job">
            <input
              id="career-job"
              className="advisor-input"
              list="career-jobs"
              value={jobText}
              onChange={(e) => setJobText(e.target.value)}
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
            <h3 className="advisor-card-title">{job?.name ?? "목표 직무를 선택해 주세요"}</h3>
            <p className="advisor-body">
              {job?.description ?? "직무 검색에 입력한 뒤 목록에서 직무를 선택할 수 있습니다."}
            </p>
            {job?.skills?.length ? <p className="advisor-caption">기술 · {job.skills.join(" · ")}</p> : null}
          </div>
          <p className="advisor-caption">
            직무가 고민되면 <a className="advisor-text-link" href={ROUTES.CAREER_JOBS}>직무 추천</a>을 받아 보세요.
          </p>
        </Card>
        <Card title="학업 조건" className="advisor-card-large">
          <div className="advisor-field-grid">
            <Field label="전공" htmlFor="career-major">
              <select id="career-major" className="advisor-input" value={majorId} onChange={(e) => setMajorId(e.target.value)}>
                {!majors.some((m) => m.id === majorId) && <option value={majorId}>{majorName(majorId)}</option>}
                {majors.map((major) => (
                  <option key={major.id} value={major.id}>
                    {major.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="시작 학기" htmlFor="career-term">
              <select id="career-term" className="advisor-input" value={startTerm} onChange={(e) => setStartTerm(e.target.value)}>
                {terms.map((term) => (
                  <option key={term} value={term}>
                    {termLabel(term)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="입학년도 · 적용 졸업요건" htmlFor="career-year">
              <select
                id="career-year"
                className="advisor-input"
                value={admissionYear}
                onChange={(e) => setAdmissionYear(e.target.value)}
              >
                {[...new Set([admissionYear, ...admissionYears])].sort().map((year) => (
                  <option key={year} value={year}>
                    {year}학번 졸업요건
                  </option>
                ))}
              </select>
            </Field>
            <Field label="학기당 학점 상한" htmlFor="career-limit">
              <select
                id="career-limit"
                className="advisor-input"
                value={creditLimit}
                onChange={(e) => setCreditLimit(Number(e.target.value))}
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
        <div className="advisor-stack advisor-stack-tight" role="radiogroup" aria-label="계획 시작 방법">
          <label className={`advisor-choice ${method === "new" ? "is-selected" : ""}`}>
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
          <label className={`advisor-choice ${method === "senior" ? "is-selected" : ""}`}>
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
        {typeof error === "string" ? <Notice error>{error}</Notice> : error && <ApiErrorNotice error={error} />}
        <Button type="submit" className="advisor-button-full" disabled={pending}>
          {pending ? "만드는 중…" : method === "senior" ? "선배 로드맵 둘러보기" : "로드맵 만들기"}
        </Button>
        <p className="advisor-caption">새 계획을 만들면 가장 최근 로드맵으로 열립니다. 기존 로드맵은 지워지지 않습니다.</p>
      </Card>
    </form>
  );
}
