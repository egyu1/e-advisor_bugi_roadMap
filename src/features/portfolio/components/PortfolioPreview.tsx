"use client";
import { usePortfolio } from "../model/portfolio-store";
import "@/styles/portfolio-export.css";

import { splitPortfolio, validationError } from "../model/portfolio-api";
import { useState } from "react";
import { Button, ButtonLink, Checkbox, Dialog, Notice } from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import { api, toApiError } from "@/lib/client/api";
import {
  labels,
  kinds,
  type Activity,
  type Kind,
} from "../model/portfolio-mock";
import { entryName, month, nameOf, webUrl } from "../model/activities";
import { numberLabel } from "../model/export";
import { PortfolioShell } from "./PortfolioShell";
import { PortfolioDocument } from "./PortfolioDocument";
import { readFile } from "../model/activities";
import { Picture } from "./ActivityDetail";
import { Bugi } from "@/components/layout/AdvisorShell";

type Step = "input" | "direct" | "recommended" | "matched" | "draft" | "final";
type Analysis = { url: string; title: string; job: string; details: Record<string, string> };
// POST /api/activities/recommend 응답
type AiResult = {
  posting: { duties: string[]; requirements: string[] } | null;
  intro: string;
  picks: {
    activityId: string;
    reason: string;
    draft: { problem: string; action: string; result: string } | null;
  }[];
};
const header = { id: "", roadmapId: null, purpose: "career" as const };
const toggle = (list: string[], id: string) =>
  list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

export function PortfolioPreview() {
  const { items, student, jobs, status, error: loadError } = usePortfolio(true);
  const [step, setStep] = useState<Step>("input");
  function go(next: Step) {
    setStep(next);
    window.scrollTo(0, 0);
  }
  const [body, setBody] = useState("");
  const [analysis, setAnalysis] = useState<Analysis>();
  const [jobChoice, setJob] = useState("");
  const job = jobChoice || student.job || jobs[0]?.name || "희망 직무";
  // AI 추천 결과(추천 기록 ID, 기록별 추천 이유)와 진행 상태
  const [suggested, setSuggested] = useState<string[]>([]);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [thinking, setThinking] = useState(false);
  const [aiError, setAiError] = useState("");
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
  const selected = ids ?? items.filter((a) => a.selected).map((a) => a.id);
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
  /** AI 기록 추천. postingText 가 있으면 공고 분석도 함께. 10~20초 걸린다. */
  async function askAi(target: string, postingText?: string) {
    setThinking(true);
    setAiError("");
    try {
      const jobId = jobs.find((j) => j.name === target)?.id;
      const result = await api<AiResult>("/api/activities/recommend", {
        method: "POST",
        body: {
          ...(jobId ? { jobId } : { jobText: target }),
          ...(postingText ? { postingText } : {}),
          maxPicks: 6,
        },
        timeoutMs: 60000,
      });
      const ids = result.picks
        .map((p) => p.activityId)
        .filter((id) => items.some((a) => a.id === id));
      setSuggested(ids);
      setReasons(
        Object.fromEntries(result.picks.map((p) => [p.activityId, p.reason])),
      );
      // 프로젝트 초안(문제 / 내가 바꾼 점 / 확인한 결과)은 화면에서 고칠 수 있게 draft 로 둔다.
      setDraft(
        Object.fromEntries(
          result.picks
            .filter((p) => p.draft)
            .map((p) => [
              p.activityId,
              {
                ...(p.draft!.problem && { problem: p.draft!.problem }),
                ...(p.draft!.action && { description: p.draft!.action }),
                ...(p.draft!.result && { result: p.draft!.result }),
              },
            ]),
        ),
      );
      setIntro(result.intro || null);
      return { ids, posting: result.posting };
    } catch (e) {
      setAiError(toApiError(e).message);
      return null;
    } finally {
      setThinking(false);
    }
  }
  function start() {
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
        <button className="pf-link" onClick={() => show(a)}>
          자료 확인
        </button>
      </div>
    );
  }
  const introduction =
    intro ??
    job + " 직무를 목표로 " + chosen.map(nameOf).join(", ") + " 경험을 쌓았습니다.";
  const { portfolio } = splitPortfolio(
    { ...header, title: documentTitle, intro: introduction },
    chosen.map((a) => ({ ...a, title: nameOf(a), selected: true })),
  );
  const invalid = validationError(portfolio);
  const create = (
    <Button disabled={!chosen.length || thinking} onClick={start}>
      {analysis ? "AI 맞춤 초안 만들기" : "선택한 기록으로 초안 만들기"}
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
      {status === "error" && <Notice error>{loadError}</Notice>}
      {status === "ready" && !items.length && (
        <Notice>
          아직 활동 기록이 없어요.{" "}
          <a className="advisor-text-link" href={ROUTES.PORTFOLIO}>
            학기별 보기
          </a>
          에서 프로젝트·수상·자격증을 먼저 추가해 주세요.
        </Notice>
      )}
      {thinking && (
        <Notice>
          AI가 기록을 살펴보고 있어요. 10~20초 정도 걸려요.
        </Notice>
      )}
      {aiError && <Notice error>{aiError}</Notice>}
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
            <label>
              채용 공고 내용
              <textarea
                rows={7}
                maxLength={5000}
                value={body}
                placeholder={
                  "공고의 회사·직무, 주요 업무, 자격 요건, 우대 사항을 붙여넣어 주세요."
                }
                onChange={(e) => setBody(e.target.value)}
              />
            </label>
            <small>
              공고 링크는 열지 않아요. 공고 페이지의 내용을 복사해 붙여넣어
              주세요. ({body.length}/5000자)
            </small>
            <div className="pf-between pf-end">
              <button
                className="pf-link"
                onClick={() => {
                  setAnalysis(undefined);
                  select(null);
                  go("direct");
                }}
              >
                공고 없이 만들기
              </button>
              <Button
                disabled={!body.trim() || thinking || !items.length}
                onClick={async () => {
                  const result = await askAi(job, body.trim());
                  if (!result) return;
                  const lines = body.trim().split("\n").filter((l) => l.trim());
                  setAnalysis({
                    url: "",
                    title: lines[0]?.trim().slice(0, 60) || "입력한 공고",
                    job,
                    details: {
                      "주요 업무": result.posting?.duties.join(" · ") || "공고에서 찾지 못했어요",
                      "자격 요건":
                        result.posting?.requirements.join(" · ") || "공고에서 찾지 못했어요",
                    },
                  });
                  select(result.ids);
                  expand(false);
                  go("matched");
                }}
              >
                {thinking ? "AI가 공고를 읽는 중…" : "공고 맞춤 AI 추천받기"}
              </Button>
            </div>
          </section>
          <section className="pf-box pf-stack">
            <h2>내 포트폴리오 자료</h2>
            <p>AI가 추천한 기록을 직접 추가하거나 뺄 수 있어요.</p>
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
              AI 추천 결과입니다. 포트폴리오에 담을 기록과 첨부 자료를 골라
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
              <button
                className="pf-link pf-change-selection"
                onClick={() => expand(!expanded)}
              >
                {expanded ? "목록 접기" : "전체 기록에서 변경"}
              </button>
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
            <select
              aria-label="희망 직무"
              value={job}
              disabled={thinking}
              onChange={async (e) => {
                setJob(e.target.value);
                if (step === "recommended") {
                  const result = await askAi(e.target.value);
                  if (result) select(result.ids);
                }
              }}
            >
              {(jobs.some((j) => j.name === job)
                ? jobs
                : [{ id: "", name: job }, ...jobs]
              ).map((j) => (
                <option key={j.id || j.name}>{j.name}</option>
              ))}
            </select>
            <Button
              disabled={thinking || !items.length}
              onClick={async () => {
                if (step === "recommended") {
                  select(manualSelection);
                  setDraft({});
                  setIntro(null);
                  go("direct");
                } else {
                  const result = await askAi(job);
                  if (!result) return;
                  rememberSelection(ids);
                  select(result.ids);
                  go("recommended");
                }
              }}
            >
              {thinking
                ? "AI가 기록을 고르는 중…"
                : step === "recommended"
                  ? "직접 선택으로 돌아가기"
                  : "AI로 기록 추천받기"}
            </Button>
          </div>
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
                <textarea
                  aria-label="초안 문구"
                  maxLength={5000}
                  required
                  name="text"
                  rows={6}
                  defaultValue={current ? current.description : introduction}
                />
                <small>입력한 기록과 맞는지 확인해 주세요.</small>
                <div className="pf-between">
                  {projects.length > 0 && (
                    <label className="pf-upload">
                      사진 변경
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={async (e) => {
                          const file = e.target.files?.[0],
                            p = current ?? projects[0];
                          if (!file || !file.type.startsWith("image/")) return;
                          try {
                            const src = await readFile(file);
                            setDraft({
                              ...draft,
                              [p.id]: {
                                ...draft[p.id],
                                photos: [
                                  { src, caption: file.name },
                                  ...(p.photos ?? []).slice(1),
                                ],
                              },
                            });
                            hidePhotos(
                              hiddenPhotos.filter((id) => id !== p.id),
                            );
                            warn("");
                          } catch (err) {
                            warn(String(err));
                          }
                        }}
                      />
                    </label>
                  )}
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
              <Button
                disabled={
                  !!invalid ||
                  !chosen.length ||
                  !checks.every((c) => checked.includes(c))
                }
                onClick={() => {
                  const previousTitle = document.title;
                  document.title =
                    student.name + "_" + documentTitle.replaceAll(" ", "_");
                  try {
                    window.print();
                  } finally {
                    document.title = previousTitle;
                    finish(true);
                  }
                }}
              >
                PDF 내보내기
              </Button>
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
          <small>
            인쇄 창에서 PDF로 저장을 선택한 경우 저장 위치를 확인해 주세요.
          </small>
        </div>
      </Dialog>
    </PortfolioShell>
  );
}
