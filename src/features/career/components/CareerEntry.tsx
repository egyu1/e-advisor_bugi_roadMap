"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { EntryShell } from "@/components/layout/EntryShell";
import { ApiErrorNotice } from "@/components/layout/ApiState";
import { BugiLoading } from "@/components/loading/BugiLoading";
import { Button, ButtonLink, Notice } from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import { api, toApiError, type ApiError } from "@/lib/client/api";
import { useCurrentRoadmap, useJobs, useMe, type Job } from "@/lib/client/data";
import { TRACK_OPTIONS } from "@/features/roadmap/model/mock-data";

type TrackRecommendation = { trackId: string; name: string; reason: string };
type JobRecommendation = {
  job: Job;
  reason: string;
  firstProject: string | null;
};

export function TrackEntry() {
  const interest = useSearchParams().get("interest");
  const track = TRACK_OPTIONS.find((option) => option.id === interest);
  if (track) return <TrackDetail track={track} />;
  return <TrackChooser />;
}

function TrackDetail({ track }: { track: (typeof TRACK_OPTIONS)[number] }) {
  const me = useMe();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState<ApiError | null>(null);
  const profile = me.data?.profile;
  const chosen = profile?.trackIds.includes(track.id) ?? false;
  async function choose() {
    if (!profile) return;
    setPending(true);
    setError(null);
    try {
      // 고른 트랙을 제1트랙으로 두고, 기존 트랙은 뒤에 유지한다(최대 2개).
      const trackIds = [track.id, ...profile.trackIds.filter((id) => id !== track.id)].slice(0, 2);
      await api("/api/me", { method: "POST", body: { ...profile, trackIds } });
      me.reload();
      setMessage(`${track.name}을 내 트랙으로 저장했습니다.`);
    } catch (e) {
      setError(toApiError(e));
    } finally {
      setPending(false);
    }
  }
  return (
    <EntryShell
      section="트랙 살펴보기"
      title={`${track.name}을 살펴보세요`}
      description={track.description}
    >
      <ButtonLink variant="primary" href={`${ROUTES.CAREER_JOBS}?track=${track.id}`}>
        관련 직무 추천받기
      </ButtonLink>
      {profile && (
        <Button variant="secondary" onClick={choose} disabled={pending || chosen}>
          {chosen ? "내 트랙으로 저장됨" : pending ? "저장 중…" : "이 트랙을 내 트랙으로 저장"}
        </Button>
      )}
      <ButtonLink href={ROUTES.CAREER_TRACKS}>관심 분야 바꾸기</ButtonLink>
      {message && <Notice>{message}</Notice>}
      {error && <ApiErrorNotice error={error} />}
    </EntryShell>
  );
}

function TrackChooser() {
  const [customOpen, setCustomOpen] = useState(false);
  const [customInterest, setCustomInterest] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [results, setResults] = useState<TrackRecommendation[] | null>(null);
  async function recommend(event: FormEvent) {
    event.preventDefault();
    if (!customInterest.trim()) return;
    setPending(true);
    setError(null);
    try {
      const data = await api<{ recommendations: TrackRecommendation[] }>("/api/tracks/recommend", {
        method: "POST",
        body: { interest: customInterest },
        timeoutMs: 40000,
      });
      setResults(data.recommendations);
    } catch (e) {
      setError(toApiError(e));
    } finally {
      setPending(false);
    }
  }
  return (
    <EntryShell
      section="트랙 탐색"
      title="어떤 일이 재밌나요?"
      description={`${TRACK_OPTIONS.length}개 트랙 중 관심 있는 분야를 고르거나 직접 적어 주세요.`}
    >
      {TRACK_OPTIONS.map((option) => (
        <ButtonLink
          key={option.id}
          className="entry-track-choice"
          href={`${ROUTES.CAREER_TRACKS}?interest=${option.id}`}
        >
          <span>{option.interest}</span>
          <span className="entry-track-name">{option.name}</span>
        </ButtonLink>
      ))}
      <Button
        variant="secondary"
        aria-expanded={customOpen}
        aria-controls="custom-interest-panel"
        onClick={() => setCustomOpen((open) => !open)}
      >
        직접 입력하기
      </Button>
      <div id="custom-interest-panel" hidden={!customOpen}>
        <form className="entry-custom-interest" onSubmit={recommend}>
          <label htmlFor="custom-interest">어떤 일을 해 보고 싶나요?</label>
          <textarea
            id="custom-interest"
            className="advisor-input"
            rows={4}
            maxLength={500}
            value={customInterest}
            onChange={(event) => setCustomInterest(event.target.value)}
            placeholder="예: 사람들이 편하게 사용할 수 있는 앱을 만들고 싶어요."
            aria-describedby="custom-interest-help custom-interest-count"
          />
          <span id="custom-interest-count" className="entry-interest-count">
            {customInterest.length} / 500자
          </span>
          <p id="custom-interest-help" className="entry-preview-note">
            입력한 내용만 AI 추천에 사용합니다. 이름이나 학번은 적지 마세요.
          </p>
          <Button type="submit" variant="primary" disabled={pending || !customInterest.trim()}>
            {pending ? "추천받는 중…" : "입력한 관심사로 트랙 추천받기"}
          </Button>
        </form>
        {pending && (
          <BugiLoading variant="match" title="관심사에 맞는 트랙을 찾고 있어요" layout="inline" />
        )}
        {error && <ApiErrorNotice error={error} />}
        {results && !pending && (
          <div className="advisor-stack advisor-stack-tight" aria-label="트랙 추천 결과">
            {results.map((item, index) => (
              <ButtonLink
                key={item.trackId}
                className="entry-track-choice"
                href={`${ROUTES.CAREER_TRACKS}?interest=${item.trackId}`}
              >
                <span>
                  {index + 1}순위 · {item.reason}
                </span>
                <span className="entry-track-name">{item.name}</span>
              </ButtonLink>
            ))}
          </div>
        )}
      </div>
      <ButtonLink href={ROUTES.PROFILE}>학년 다시 선택</ButtonLink>
    </EntryShell>
  );
}

export function JobEntry() {
  const router = useRouter();
  const params = useSearchParams();
  const trackId = TRACK_OPTIONS.find((t) => t.id === params.get("track"))?.id ?? null;
  const me = useMe();
  const { jobs, error: jobsError } = useJobs();
  const [interest, setInterest] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [results, setResults] = useState<JobRecommendation[] | null>(null);
  const [showAll, setShowAll] = useState(false);
  const profileTrack = me.data?.profile?.trackIds[0] ?? null;
  const track = trackId ?? profileTrack;
  const trackName = TRACK_OPTIONS.find((t) => t.id === track)?.name;
  const visibleJobs = jobs.filter((job) => job.id !== "test-job");
  // 학업 기록: 현재 로드맵에서 이수 완료로 표시한 과목 코드(과목명만 AI에 전달된다)
  const { roadmap } = useCurrentRoadmap();
  const doneCourseIds = [
    ...new Set(
      roadmap?.terms.flatMap((t) =>
        t.todos.filter((todo) => todo.type === "course" && todo.status === "done").map((todo) => todo.courseId!),
      ) ?? [],
    ),
  ].slice(0, 30);

  function chooseJob(id: string) {
    router.push(`${ROUTES.CAREER_SETUP}?job=${encodeURIComponent(id)}`);
  }
  async function recommend(event: FormEvent) {
    event.preventDefault();
    if (!interest.trim() && !track && !doneCourseIds.length) return;
    setPending(true);
    setError(null);
    try {
      const data = await api<{ recommendations: JobRecommendation[] }>("/api/jobs/recommend", {
        method: "POST",
        body: {
          interest: interest.trim() || undefined,
          trackId: track ?? undefined,
          courseIds: doneCourseIds.length ? doneCourseIds : undefined,
        },
        timeoutMs: 45000,
      });
      setResults(data.recommendations);
    } catch (e) {
      setError(toApiError(e));
    } finally {
      setPending(false);
    }
  }
  return (
    <EntryShell
      section="직무 탐색"
      title="어떤 직무가 궁금해요?"
      description={[trackName && `${trackName} 기준`, doneCourseIds.length && `이수 과목 ${doneCourseIds.length}개 반영`].filter(Boolean).join(" · ") || "관심사를 적으면 맞는 직무를 추천합니다."}
    >
      <form className="entry-custom-interest" onSubmit={recommend}>
        <label htmlFor="job-interest">해 보고 싶은 일이나 재밌었던 수업을 적어 주세요</label>
        <textarea
          id="job-interest"
          className="advisor-input"
          rows={3}
          maxLength={500}
          value={interest}
          onChange={(event) => setInterest(event.target.value)}
          placeholder="예: 데이터에서 규칙을 찾는 게 재밌어요."
        />
        <span className="entry-interest-count">{interest.length} / 500자</span>
        <Button type="submit" variant="primary" disabled={pending || (!interest.trim() && !track && !doneCourseIds.length)}>
          {pending ? "추천받는 중…" : "관심사와 학업 기록으로 직무 찾기"}
        </Button>
      </form>
      {pending && (
        <BugiLoading variant="match" title="나에게 맞는 직무를 찾고 있어요" layout="inline" />
      )}
      {error && <ApiErrorNotice error={error} />}
      {results && !pending && (
        <div className="advisor-stack advisor-stack-tight" aria-label="직무 추천 결과">
          {results.map((item) => (
            <div className="advisor-inset" key={item.job.id}>
              <strong>{item.job.name}</strong>
              <p className="advisor-body">{item.reason}</p>
              {item.firstProject && (
                <p className="advisor-caption">첫 프로젝트 · {item.firstProject}</p>
              )}
              <div>
                <Button onClick={() => chooseJob(item.job.id)}>이 직무로 계획 세우기</Button>
              </div>
            </div>
          ))}
        </div>
      )}
      <Button variant="secondary" onClick={() => setShowAll((v) => !v)} aria-expanded={showAll}>
        {showAll ? "전체 직무 접기" : `전체 직무 ${visibleJobs.length}개 보기`}
      </Button>
      {jobsError && <ApiErrorNotice error={jobsError} />}
      {showAll &&
        visibleJobs.map((job) => (
          <Button key={job.id} onClick={() => chooseJob(job.id)}>
            {job.name}
            {job.skills?.length ? `　·　${job.skills.slice(0, 3).join(" · ")}` : ""}
          </Button>
        ))}
      <ButtonLink href={ROUTES.SENIOR_ROADMAPS}>선배의 계획 먼저 보기</ButtonLink>
      <ButtonLink href={ROUTES.PROFILE}>학년 다시 선택</ButtonLink>
    </EntryShell>
  );
}
