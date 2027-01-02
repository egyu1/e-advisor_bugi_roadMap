"use client";
import { usePortfolioStore } from "../model/portfolio-store";
import "@/styles/portfolio-export.css";

import { useState } from "react";
import {
  Input,
  Select,
  Textarea,
  Button,
  ButtonLink,
  Checkbox,
  Dialog,
} from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import {
  student,
  labels,
  kinds,
  type Activity,
  type Kind,
} from "../model/portfolio-mock";
import { entryName, month, nameOf, webUrl } from "../model/activities";
import { numberLabel } from "../model/export";
import { PortfolioShell } from "./PortfolioShell";
import { PortfolioDocument } from "./PortfolioDocument";
import { PortfolioGate } from "./PortfolioGate";
import { Picture } from "./ActivityDetail";
import { Bugi } from "@/components/layout/AdvisorShell";
import { api, toApiError } from "@/lib/client/api";

// POST /api/portfolios/recommend 응답
type Analysis = {
  companyName: string | null;
  jobTitle: string | null;
  responsibilities: string[];
  qualifications: string[];
  preferredQualifications: string[];
  sourceUrl: string | null;
};
type RecommendResult = {
  analysis: Analysis | null;
  recommendations: { activityId: string; reason: string }[];
};
// 화면에 보여 주는 공고 분석
type PostingView = {
  url: string;
  title: string;
  job: string;
  details: Record<string, string>;
  raw: Analysis;
};
function toPostingView(a: Analysis, fallbackJob: string): PostingView {
  const details: Record<string, string> = {};
  if (a.responsibilities.length) details["주요 업무"] = a.responsibilities.join(" · ");
  if (a.qualifications.length) details["자격 요건"] = a.qualifications.join(" · ");
  if (a.preferredQualifications.length)
    details["우대 사항"] = a.preferredQualifications.join(" · ");
  return {
    url: a.sourceUrl ?? "",
    title:
      [a.companyName, a.jobTitle].filter(Boolean).join("　/　") || "입력한 채용 공고",
    job: a.jobTitle || fallbackJob,
    details,
    raw: a,
  };
}
const MAX_ITEMS = 12;

type Step = "input" | "direct" | "recommended" | "matched" | "draft" | "final";
const toggle = (list: string[], id: string) =>
  list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

export function PortfolioPreview() {
  return (
    <PortfolioGate>
      <PortfolioPreviewView />
    </PortfolioGate>
  );
}

function PortfolioPreviewView() {
  const { items, jobs, jobId: myJobId } = usePortfolioStore();
  const [busy, setBusy] = useState("");
  const [suggested, setSuggested] = useState<string[]>([]);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [postingText, setPostingText] = useState("");
  const [step, setStep] = useState<Step>("input");
  function go(next: Step) {
    setStep(next);
    window.scrollTo(0, 0);
  }
  const [url, setUrl] = useState(""),
    [body, setBody] = useState(""),
    [manual, setManual] = useState(false);
  const [linkUnavailable, setLinkUnavailable] = useState(false);
  const [analysis, setAnalysis] = useState<PostingView>();
  const [job, setJob] = useState(student.job);
  const [manualSelection, rememberSelection] = useState<string[] | null>(null);
  const [ids, select] = useState<string[] | null>(null);
  const [hiddenPhotos, hidePhotos] = useState<string[]>([]),
    [hiddenLinks, hideLinks] = useState<string[]>([]);
  const [inspect, show] = useState<Activity>();
  const [draft, setDraft] = useState<Record<string, Partial<Activity>>>({});
  const [intro, setIntro] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [checked, check] = useState<string[]>([]);
  const [done, finish] = useState(false);
  const [error, warn] = useState("");
  const [expanded, expand] = useState(false);
  const [previous, back] = useState<Step>("direct");
  const selected = ids ?? [];
  const jobIdOf = (name: string) =>
    jobs.find((j) => j.name === name)?.id ?? (name === student.job ? myJobId : null);
  /** 활동 추천(POST /api/portfolios/recommend). 성공하면 추천 활동 ID 를 돌려준다. */
  async function requestRecommend(body: Record<string, unknown>) {
    const result = await api<RecommendResult>("/api/portfolios/recommend", {
      method: "POST",
      body: { ...body, maxRecommendations: 6 },
      timeoutMs: 60000,
    });
    const ids = result.recommendations.map((r) => r.activityId);
    setSuggested(ids);
    setReasons(Object.fromEntries(result.recommendations.map((r) => [r.activityId, r.reason])));
    return { ids, analysis: result.analysis };
  }
  const chosen = items
    .filter((a) => selected.includes(a.id))
    .map((a) => ({
      ...a,
      ...draft[a.id],
      ...(hiddenPhotos.includes(a.id) ? { photos: [] } : {}),
      ...(hiddenLinks.includes(a.id)
        ? { file: undefined, link: undefined }
        : {}),
    }));
  const projects = chosen.filter((a) => a.kind === "project");
  const currentPage = Math.min(page, projects.length),
    current = projects[currentPage - 1];
  const summary = kinds
    .map(
      (k) => labels[k] + " " + chosen.filter((a) => a.kind === k).length + "건",
    )
    .join("　·　");
  const direct = step === "direct" || step === "recommended",
    final = step === "final",
    review = step === "draft" || final;
  const title = {
    input: "포트폴리오 내보내기",
    direct: "어떤 기록을 포트폴리오에 담을까요?",
    recommended: "추천한 기록을 확인해 주세요",
    matched: "포트폴리오 내보내기",
    draft: analysis ? "AI 초안 검토" : "포트폴리오 초안",
    final: "포트폴리오 미리보기",
  }[step];
  const description = review
    ? (analysis?.title ?? job + "　/　공고 없이 만들기")
    : direct
      ? "세 항목에서 여러 기록을 고르거나 AI가 골라 준 기록으로 시작하세요."
      : "채용 공고에 맞춰 경험을 고르고 PDF로 저장하세요.";
  const checks = [
    "이름과 연락처",
    "수상 내역 " +
      chosen.filter((a) => a.kind === "award").length +
      "건과 자격증 " +
      chosen.filter((a) => a.kind === "certificate").length +
      "건",
    "프로젝트 " +
      projects.length +
      "건과 결과물 사진 " +
      projects.reduce((n, p) => n + (p.photos?.length ?? 0), 0) +
      "장",
    "외부에서 열 수 있는 자료 링크",
  ];
  const documentTitle = job + " 포트폴리오";
  async function start() {
    if (chosen.length > MAX_ITEMS) {
      warn(`포트폴리오에는 최대 ${MAX_ITEMS}건까지 담을 수 있어요.`);
      return;
    }
    warn("");
    // 공고 맞춤이면 AI 초안(POST /api/portfolios/draft)으로 자기소개와 프로젝트 문구를 채운다.
    if (analysis) {
      setBusy("draft");
      try {
        const targetJobId = jobIdOf(job);
        const result = await api<{
          intro: string;
          items: { activityId: string; summary: string; problem: string; description: string; result: string }[];
        }>("/api/portfolios/draft", {
          method: "POST",
          body: {
            activityIds: chosen.map((a) => a.id),
            ...(targetJobId ? { targetJobId } : {}),
            analysis: analysis.raw,
            ...(postingText ? { jobPostingText: postingText } : {}),
          },
          timeoutMs: 90000,
        });
        setIntro(result.intro || null);
        setDraft(
          Object.fromEntries(
            result.items.map((d) => [
              d.activityId,
              {
                problem: d.problem || undefined,
                description: d.description || undefined,
                result: d.result || undefined,
              },
            ]),
          ),
        );
      } catch (err) {
        warn(toApiError(err).message);
        setBusy("");
        return;
      }
      setBusy("");
    }
    back(step);
    setPage(analysis && projects.length ? 1 : 0);
    go("draft");
  }
  function group(k: Kind) {
    return items.filter((a) => a.kind === k);
  }
  function choices(k: Kind) {
    return (
      <section className="pf-box" key={k}>
        <div className="pf-between">
          <h3>{labels[k]}</h3>
          <b className="pf-link">
            {group(k).filter((a) => selected.includes(a.id)).length} /{" "}
            {group(k).length}건
          </b>
        </div>
        {group(k).map((a) => (
          <div
            className="pf-choice"
            data-selected={selected.includes(a.id)}
            key={a.id}
          >
            <Checkbox
              checked={selected.includes(a.id)}
              onChange={() => select(toggle(selected, a.id))}
            >
              {nameOf(a)}
              {step === "recommended" && suggested.includes(a.id) && (
                <b className="pf-link">　AI 추천</b>
              )}
              <small>{entryName(a, items) || a.role || month(a.date)}</small>
            </Checkbox>
          </div>
        ))}
      </section>
    );
  }
  function options(a: Activity) {
    return (
      <div className="pf-between" key={a.id}>
        {!!a.photos?.length && (
          <Checkbox
            checked={!hiddenPhotos.includes(a.id)}
            onChange={() => hidePhotos(toggle(hiddenPhotos, a.id))}
          >
            결과물 사진 {a.photos.length}장
          </Checkbox>
        )}
        {(a.link || webUrl(a.file?.src)) && (
          <Checkbox
            checked={!hiddenLinks.includes(a.id)}
            onChange={() => hideLinks(toggle(hiddenLinks, a.id))}
          >
            공개 자료 링크
          </Checkbox>
        )}
        <Button variant="plain" className="pf-link" onClick={() => show(a)}>
          자료 확인
        </Button>
      </div>
    );
  }
  const introduction =
    intro ??
    job +
      " 직무를 목표로 " +
      chosen.map(nameOf).join(", ") +
      " 경험을 쌓았습니다.";
  const portfolio = { title: documentTitle, intro: introduction };
  const invalid =
    introduction.length > 5000
      ? "자기소개는 5000자 이내로 입력해 주세요."
      : chosen.length > MAX_ITEMS
        ? `포트폴리오에는 최대 ${MAX_ITEMS}건까지 담을 수 있어요.`
        : null;
  /** 서버에서 PDF 를 만들어 내려받는다(POST /api/portfolios/export). */
  async function exportPdf() {
    setBusy("export");
    warn("");
    try {
      const targetJobId = jobIdOf(job);
      const blob = await api<Blob>("/api/portfolios/export", {
        method: "POST",
        blob: true,
        timeoutMs: 90000,
        body: {
          title: documentTitle,
          purpose: analysis ? "job-posting" : "career",
          ...(targetJobId ? { targetJobId } : {}),
          intro: introduction,
          items: chosen.map((a) => ({
            activityId: a.id,
            ...(a.kind === "project"
              ? {
                  problem: a.problem || undefined,
                  description: a.description || undefined,
                  result: a.result || undefined,
                  selectedPhotoIds: (a.photos ?? []).flatMap((p) => (p.fileId ? [p.fileId] : [])),
                  includeAttachment: !!a.file,
                  includeLink: !!a.link,
                }
              : { includeLink: !!a.link }),
          })),
        },
      });
      const href = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = href;
      link.download = student.name + "_" + documentTitle.replaceAll(" ", "_") + ".pdf";
      link.click();
      setTimeout(() => URL.revokeObjectURL(href), 10000);
      finish(true);
    } catch (err) {
      warn(toApiError(err).message);
    } finally {
      setBusy("");
    }
  }
  const create = (
    <Button disabled={!chosen.length || !!busy} onClick={() => void start()}>
      {busy === "draft"
        ? "AI가 초안을 쓰는 중…"
        : analysis
          ? "AI 맞춤 초안 만들기"
          : "선택한 기록으로 초안 만들기"}
    </Button>
  );
  return (
    <PortfolioShell
      title={title}
      description={description}
      actions={
        review && !analysis && !final ? (
          <Button variant="secondary" onClick={() => go(previous)}>
            ← 기록 다시 선택
          </Button>
        ) : direct ? (
          <Button variant="secondary" onClick={() => go("input")}>
            ← 내보내기
          </Button>
        ) : (
          <ButtonLink href={ROUTES.PORTFOLIO}>← 학기별 보기</ButtonLink>
        )
      }
    >
      {!direct && !review && (
        <ol className="pf-steps">
          {[
            "채용 공고 입력",
            "AI 추천 확인 및 자료 선택",
            "초안 검토 및 PDF 저장",
          ].map((text, i) => (
            <li
              key={text}
              aria-current={
                i === (step === "input" ? 0 : 1) ? "step" : undefined
              }
            >
              {numberLabel(i + 1)}　{text}
            </li>
          ))}
        </ol>
      )}
      {step === "input" && (
        <div className="pf-export">
          <section className="pf-box pf-stack">
            <h2>어떤 공고에 지원하나요?</h2>
            <p>
              AI가 공고의 주요 업무와 자격 요건에 맞춰 프로젝트, 수상 내역,
              자격증을 추천해 드려요.
            </p>
            {manual ? (
              <label>
                공고 내용 직접 입력
                <Textarea
                  rows={5}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                />
              </label>
            ) : (
              <label>
                채용 공고 링크
                <Input
                  type="url"
                  value={url}
                  onChange={(e) => {
                    setUrl(e.target.value);
                    setLinkUnavailable(false);
                  }}
                />
              </label>
            )}
            <small>
              {manual && linkUnavailable
                ? "이 링크는 읽을 수 없었어요. 공고 내용을 직접 붙여 넣어 주세요."
                : manual
                  ? "입력한 공고 내용을 AI가 분석해 기록을 추천합니다."
                  : "링크를 읽지 못하면 공고 내용을 직접 붙여 넣어 주세요."}
            </small>
            {error && step === "input" && <p role="alert">{error}</p>}
            <div>
              <Button variant="secondary" onClick={() => setManual(!manual)}>
                {manual ? "공고 링크 입력" : "공고 내용 직접 입력"}
              </Button>
            </div>
            <div className="pf-between pf-end">
              <Button
                variant="plain"
                className="pf-link"
                onClick={() => {
                  setAnalysis(undefined);
                  select(null);
                  go("direct");
                }}
              >
                공고 없이 만들기
              </Button>
              <Button
                disabled={(manual ? !body.trim() : !webUrl(url)) || !!busy}
                onClick={async () => {
                  setBusy("recommend");
                  warn("");
                  try {
                    const targetJobId = jobIdOf(student.job);
                    const text = manual ? body.trim().slice(0, 8000) : "";
                    const result = await requestRecommend({
                      ...(manual ? { jobPostingText: text } : { jobPostingUrl: url.trim() }),
                      ...(targetJobId ? { targetJobId } : {}),
                    });
                    if (!result.analysis) throw new Error("공고를 분석하지 못했어요.");
                    const view = toPostingView(result.analysis, student.job);
                    setPostingText(text);
                    setAnalysis(view);
                    // 공고 직무명이 직무 목록에 있으면 그 직무로, 없으면 내 목표 직무로 만든다
                    setJob(jobs.some((j) => j.name === view.job) ? view.job : student.job);
                    select(result.ids);
                    expand(false);
                    go("matched");
                  } catch (err) {
                    const e = toApiError(err);
                    if (e.code === "posting_unreadable") {
                      setLinkUnavailable(true);
                      setManual(true);
                    } else warn(err instanceof Error && !("status" in err) ? err.message : e.message);
                  } finally {
                    setBusy("");
                  }
                }}
              >
                {busy === "recommend" ? "AI가 공고를 읽는 중…" : "공고 맞춤 AI 추천받기"}
              </Button>
            </div>
          </section>
          <section className="pf-box pf-stack">
            <h2>내 포트폴리오 자료</h2>
            <p>AI가 추천한 기록은 직접 추가하거나 뺄 수 있어요.</p>
            {kinds.map((k) => (
              <b className="pf-count" key={k}>
                {labels[k]}　{group(k).length}건
              </b>
            ))}
            <h3>사진과 첨부파일</h3>
            <p>
              사진은 본문에 배치하고, 첨부파일은 공개 링크를 확인한 자료만 PDF에
              포함합니다.
            </p>
          </section>
        </div>
      )}
      {step === "matched" && analysis && (
        <div className="pf-export pf-match">
          <section className="pf-box pf-stack">
            <h3>공고 분석 결과</h3>
            <h2>{analysis.title}</h2>
            {webUrl(analysis.url) && (
              <a
                className="pf-link"
                href={webUrl(analysis.url)}
                target="_blank"
                rel="noreferrer"
              >
                공고 원문 보기
              </a>
            )}
            <hr />
            {Object.entries(analysis.details).map(([key, v]) => (
              <div key={key}>
                <small>{key}</small>
                <b>{v}</b>
              </div>
            ))}
            <div>
              <Button variant="secondary" onClick={() => go("input")}>
                공고 다시 입력
              </Button>
            </div>
          </section>
          <section className="pf-box pf-stack">
            <h2>AI가 이 공고에 맞는 기록 {suggested.length}건을 추천했어요</h2>
            <p>
              추천 이유를 확인하고 포트폴리오에 담을 기록과 첨부 자료를 골라
              주세요.
            </p>
            {group("project")
              .filter(
                (a) => suggested.includes(a.id) || selected.includes(a.id),
              )
              .map((a) => (
                <div key={a.id} className="pf-count pf-stack">
                  <div className="pf-between">
                    <Checkbox
                      checked={selected.includes(a.id)}
                      onChange={() => select(toggle(selected, a.id))}
                    >
                      {a.title}
                    </Checkbox>
                    <b className="pf-link">{reasons[a.id] || a.role}</b>
                  </div>
                  {options(a)}
                </div>
              ))}
            <div className="pf-secondary-choices pf-stack">
              {(["award", "certificate"] as const).map((k) => {
                const pool = group(k).filter(
                    (a) => suggested.includes(a.id) || selected.includes(a.id),
                  ),
                  picked = pool.filter((a) => selected.includes(a.id));
                return (
                  <Checkbox
                    key={k}
                    disabled={!pool.length}
                    checked={picked.length > 0}
                    onChange={(v) =>
                      select([
                        ...selected.filter(
                          (id) => !pool.some((a) => a.id === id),
                        ),
                        ...(v ? pool.map((a) => a.id) : []),
                      ])
                    }
                  >
                    {labels[k]} {picked.length}건　　{" "}
                    {picked.map(nameOf).join(" · ")}
                  </Checkbox>
                );
              })}
              <Button
                variant="plain"
                className="pf-link pf-change-selection"
                onClick={() => expand(!expanded)}
              >
                {expanded ? "목록 접기" : "전체 기록에서 변경"}
              </Button>
            </div>
            {expanded && kinds.map(choices)}
            <div className="pf-between pf-end">
              <small>{summary}</small>
              {create}
            </div>
          </section>
        </div>
      )}
      {direct && (
        <>
          <div className="pf-box pf-between pf-recommend">
            <div>
              <h3>
                {step === "recommended"
                  ? job + "에게 추천한 이유"
                  : "어떤 경험을 골라야 할지 고민된다면"}
              </h3>
              <p>
                {step === "recommended"
                  ? suggested.length
                    ? "직무와 관련된 프로젝트와 연결 수상, 자격증을 골랐어요. 선택한 기록은 직접 바꿀 수 있어요."
                    : "추천할 기록이 없습니다."
                  : "희망 직무와 프로젝트 기여 내용을 바탕으로 관련 수상과 자격증까지 골라 드려요."}
              </p>
            </div>
            <Select
              aria-label="희망 직무"
              value={job}
              onChange={(e) => {
                setJob(e.target.value);
                if (step === "recommended") {
                  select(manualSelection);
                  go("direct");
                }
              }}
            >
              {!jobs.some((j) => j.name === job) && <option>{job}</option>}
              {jobs.map((j) => (
                <option key={j.id}>{j.name}</option>
              ))}
            </Select>
            <Button
              disabled={!!busy}
              onClick={async () => {
                if (step === "recommended") {
                  select(manualSelection);
                  go("direct");
                  return;
                }
                const targetJobId = jobIdOf(job);
                if (!targetJobId) {
                  warn("직무 목록에서 희망 직무를 골라 주세요.");
                  return;
                }
                setBusy("recommend");
                warn("");
                try {
                  const result = await requestRecommend({ targetJobId });
                  rememberSelection(ids);
                  select(result.ids);
                  go("recommended");
                } catch (err) {
                  warn(toApiError(err).message);
                } finally {
                  setBusy("");
                }
              }}
            >
              {busy === "recommend"
                ? "AI가 기록을 고르는 중…"
                : step === "recommended"
                  ? "직접 선택으로 돌아가기"
                  : "AI로 기록 추천받기"}
            </Button>
          </div>
          {error && <p role="alert">{error}</p>}
          <div className="pf-groups">{kinds.map(choices)}</div>
          <div className="pf-between pf-end">
            <h3>총 {chosen.length}건 선택</h3>
            <small>{summary}</small>
            <Button variant="quiet" onClick={() => select([])}>
              선택 초기화
            </Button>
            {create}
          </div>
        </>
      )}
      {review && (
        <div className="pf-review">
          <aside className="pf-stack">
            {final ? (
              <section className="pf-stack pf-box">
                <h3>저장 전 확인</h3>
                {checks.map((c) => (
                  <Checkbox
                    key={c}
                    checked={checked.includes(c)}
                    onChange={() => check(toggle(checked, c))}
                  >
                    {c}
                  </Checkbox>
                ))}
                <hr />
                <div className="pf-between">
                  <Button variant="secondary" onClick={() => go("draft")}>
                    초안 수정
                  </Button>
                  <Button variant="secondary" onClick={() => go(previous)}>
                    자료 다시 선택
                  </Button>
                </div>
              </section>
            ) : (
              <form
                className="pf-box pf-stack"
                key={current?.id ?? "cover"}
                onSubmit={(e) => {
                  e.preventDefault();
                  const text = String(
                    new FormData(e.currentTarget).get("text"),
                  );
                  if (current)
                    setDraft({
                      ...draft,
                      [current.id]: { ...draft[current.id], description: text },
                    });
                  else setIntro(text);
                }}
              >
                <h3>{current ? "주요 기여 문구 수정" : "첫 장 자기소개"}</h3>
                <small>
                  {current
                    ? current.title + "　·　" + (currentPage + 1) + "쪽"
                    : summary}
                </small>
                <Textarea
                  aria-label="초안 문구"
                  maxLength={5000}
                  required
                  name="text"
                  rows={6}
                  defaultValue={current ? current.description : introduction}
                />
                <small>입력한 기록과 맞는지 확인해 주세요.</small>
                <div className="pf-between">
                  <small>사진은 학기별 보기에서 활동을 수정해 바꿀 수 있어요.</small>
                  <Button type="submit">수정 적용</Button>
                </div>
                {error && <p role="alert">{error}</p>}
              </form>
            )}
            {invalid && <p role="alert">{invalid}</p>}
            <b>A4 세로　 /　 총 {projects.length + 1}쪽</b>
            <div className="pf-row pf-tabs">
              {["대표작", ...projects.map((p) => p.title)].map((t, i) => (
                <Button
                  key={i}
                  variant={i === currentPage ? "primary" : "secondary"}
                  onClick={() => setPage(i)}
                >
                  {numberLabel(i + 1)} {t}
                </Button>
              ))}
            </div>
            {final ? (
              <>
                <Button
                  disabled={
                    !!invalid ||
                    !!busy ||
                    !chosen.length ||
                    !checks.every((c) => checked.includes(c))
                  }
                  onClick={() => void exportPdf()}
                >
                  {busy === "export" ? "PDF 만드는 중…" : "PDF 내보내기"}
                </Button>
                {error && <p role="alert">{error}</p>}
              </>
            ) : (
              <Button
                disabled={!!invalid}
                onClick={() => {
                  go("final");
                  setPage(0);
                  check([]);
                }}
              >
                최종 검토
              </Button>
            )}
          </aside>
          <PortfolioDocument
            items={chosen}
            job={job}
            title={portfolio.title}
            intro={portfolio.intro ?? ""}
            page={currentPage}
          />
        </div>
      )}
      {inspect && (
        <Dialog open title={inspect.title} onClose={() => show(undefined)}>
          <p>{inspect.description}</p>
          {inspect.photos?.map((photo, i) => (
            <Picture key={i} photo={photo} index={i} />
          ))}
          {[inspect.link, inspect.file?.src].map(
            (href, i) =>
              webUrl(href) && (
                <a key={i} href={webUrl(href)} target="_blank" rel="noreferrer">
                  {href}
                </a>
              ),
          )}
        </Dialog>
      )}
      <Dialog
        open={done}
        title="PDF 내보내기"
        onClose={() => finish(false)}
        footer={<Button onClick={() => finish(false)}>확인</Button>}
      >
        <div className="pf-export-result">
          <Bugi pose={16} />
          <strong>
            {student.name}_{documentTitle.replaceAll(" ", "_")}.pdf
          </strong>
          <small>내려받은 파일은 브라우저의 다운로드 폴더에서 확인해 주세요.</small>
        </div>
      </Dialog>
    </PortfolioShell>
  );
}
