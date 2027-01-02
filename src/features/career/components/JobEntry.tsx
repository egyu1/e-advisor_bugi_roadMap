"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { EntryShell } from "@/components/layout/EntryShell";
import {
  SearchInput,
  Button,
  ButtonLink,
  Checkbox,
  Dialog,
  Select,
} from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import { updatePrototype } from "@/features/roadmap/model/prototype-store";
import {
  jobsResponse,
  TRACK_OPTIONS,
} from "@/features/roadmap/model/mock-data";
import {
  interests,
  courseOptions,
  quickJobs,
  recommendJobs,
  type Job,
} from "../model/job-recommendations";

type Result = ReturnType<typeof recommendJobs>;
type Detail = { job: Job; reason?: string; firstProject?: string | null };
const filters = [
  {
    key: "interest",
    label: "1학년 관심사",
    options: interests.map((item) => ({ value: item.name, name: item.name })),
  },
  {
    key: "trackId",
    label: "선택 트랙",
    options: TRACK_OPTIONS.map((item) => ({ value: item.id, name: item.name })),
  },
  {
    key: "courseIds",
    label: "수강 내역",
    options: courseOptions.map((item) => ({
      value: item.ids.join(","),
      name: item.name,
    })),
  },
] as const;

export function JobEntry() {
  const router = useRouter();
  const heading = useRef<HTMLSpanElement>(null);
  const [query, setQuery] = useState("");
  const [detail, setDetail] = useState<Detail | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [enabled, setEnabled] = useState({
    interest: true,
    trackId: true,
    courseIds: true,
  });
  const [values, setValues] = useState({
    interest: interests[0].name,
    trackId: interests[0].track,
    courseIds: courseOptions[0].ids.join(","),
  });
  const canRecommend = Object.values(enabled).some(Boolean);
  const keyword = query.toLowerCase().replace(/\s/g, "");
  const jobs = jobsResponse.items.filter((job) =>
    keyword
      ? [job.name, job.description, ...job.skills].some((value) =>
          value.toLowerCase().replace(/\s/g, "").includes(keyword),
        )
      : quickJobs.includes(job.id),
  );

  function plan(job: Job) {
    updatePrototype((current) => ({
      ...current,
      settings: { ...current.settings, job: job.name },
    }));
    router.push(ROUTES.CAREER_SETUP);
  }
  function changePanel(next: Result | null) {
    setResult(next);
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "nearest" });
  }
  function recommend() {
    changePanel(
      recommendJobs({
        interest: enabled.interest ? values.interest : undefined,
        trackId: enabled.trackId ? values.trackId : undefined,
        courseIds: enabled.courseIds ? values.courseIds.split(",") : undefined,
      }),
    );
  }
  return (
    <EntryShell
      section="직무 탐색"
      eyebrow="2학년　/　직무 탐색"
      title={
        <span
          ref={heading}
          tabIndex={-1}
          className="outline-none"
          aria-live="polite"
        >
          {result ? "이런 직무는 어때요?" : "어떤 일을 해 보고 싶나요?"}
        </span>
      }
      description={null}
    >
      <div className="job-explorer">
        {result ? (
          <div className="job-panel job-results">
            <div className="job-heading">
              <h2>AI 추천 직무 {result.recommendations.length}개</h2>
              <Button variant="secondary" onClick={() => changePanel(null)}>
                추천 조건 변경
              </Button>
            </div>
            <p>
              {[
                result.basis.interest,
                result.basis.track?.name,
                result.basis.courses.length
                  ? `수강 ${result.basis.courses.length}과목`
                  : null,
              ]
                .filter(Boolean)
                .join("  ·  ")}
            </p>
            {result.recommendations.map((item) => (
              <Button
                variant="plain"
                className="job-result"
                key={item.job.id}
                onClick={() => setDetail(item)}
              >
                <strong>
                  {item.job.name}
                  <span>상세 보기</span>
                </strong>
                {item.reason}
              </Button>
            ))}
          </div>
        ) : (
          <div className="job-panel job-settings">
            <h2>AI 맞춤 직무 추천</h2>
            <p>아직 목표가 없다면 추천에 반영할 정보를 골라 보세요.</p>
            {filters.map(({ key, label, options }) => (
              <div className="job-field" key={key}>
                <Checkbox
                  checked={enabled[key]}
                  onChange={(checked) =>
                    setEnabled({ ...enabled, [key]: checked })
                  }
                >
                  {label}
                </Checkbox>
                <div className="job-select">
                  <Select
                    disabled={!enabled[key]}
                    aria-label={label + " 선택"}
                    value={values[key]}
                    onChange={(event) =>
                      setValues({ ...values, [key]: event.target.value })
                    }
                  >
                    {options.map((option) => (
                      <option value={option.value} key={option.value}>
                        {option.name}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
            ))}
            <Button onClick={recommend} disabled={!canRecommend}>
              {canRecommend
                ? "AI 직무 추천받기"
                : "추천 조건을 하나 이상 선택해 주세요"}
            </Button>
          </div>
        )}
        <div className="job-divider">또는 직접 찾아보기</div>
        <SearchInput
          className="entry-explore-input"
          aria-label="직무명이나 관심 키워드 검색"
          placeholder="직무명이나 관심 키워드 검색"
          maxLength={100}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <div className="job-shortcuts">
          {jobs.map((job) => (
            <Button
              key={job.id}
              variant="secondary"
              onClick={() => setDetail({ job })}
            >
              {job.name}
            </Button>
          ))}
          {!jobs.length && (
            <p role="status">
              검색 결과가 없어요. 다른 키워드로 검색해 주세요.
            </p>
          )}
        </div>
        <div className="job-links">
          <ButtonLink href={ROUTES.SENIOR_ROADMAPS}>
            선배의 계획 먼저 보기
          </ButtonLink>
          <ButtonLink href={ROUTES.PROFILE}>학년 다시 선택</ButtonLink>
        </div>
      </div>
      {detail && (
        <Dialog
          open
          title={detail.job.name}
          description={detail.job.description}
          onClose={() => setDetail(null)}
          footer={
            <>
              <Button variant="secondary" onClick={() => setDetail(null)}>
                닫기
              </Button>
              <Button onClick={() => plan(detail.job)}>
                이 직무로 계획 세우기
              </Button>
            </>
          }
        >
          {detail.reason && (
            <div>
              <strong>추천 이유</strong>
              <p>{detail.reason}</p>
            </div>
          )}
          <div>
            <strong>관련 역량</strong>
            <p>{detail.job.skills.join(" · ")}</p>
          </div>
          {detail.firstProject && (
            <div>
              <strong>첫 프로젝트 제안</strong>
              <p>{detail.firstProject}</p>
            </div>
          )}
        </Dialog>
      )}
    </EntryShell>
  );
}
