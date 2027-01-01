"use client";

import {
  removeActivity,
  saveActivity,
  usePortfolio,
} from "../model/portfolio-store";
import { useState, useCallback, useRef, useEffect } from "react";
import { Button, ButtonLink, ConfirmDialog, Notice, Spinner } from "@/components/ui";
import { toApiError } from "@/lib/client/api";
import { ROUTES } from "@/constants/routes";
import { PortfolioShell } from "./PortfolioShell";
import { ActivityForm } from "./ActivityForm";
import { ActivityDetail } from "./ActivityDetail";
import {
  kinds,
  labels,
  type Kind,
  type Activity,
} from "../model/portfolio-mock";
import { entryName, linked, month, nameOf } from "../model/activities";

type Filter = Kind | "all";
const order: Kind[] = ["award", "certificate", "project"];
function RecordCard({
  item,
  items,
  awards,
  open,
  active,
}: {
  item: Activity;
  items: Activity[];
  awards: Activity[];
  open: () => void;
  active: boolean;
}) {
  const a = item,
    award = awards[0];
  const meta =
    a.kind === "project"
      ? [a.role, a.team]
      : [a.organizer, entryName(a, items)];
  return (
    <button
      type="button"
      className={"pf-record " + a.kind}
      aria-pressed={active}
      onClick={open}
    >
      {award && (
        <span className="pf-ribbon">
          수상　 {nameOf(award)}{" "}
          {awards.length > 1 ? (
            <b>외 {awards.length - 1}건</b>
          ) : (
            <time>{month(award.date)}</time>
          )}
        </span>
      )}
      <span className="pf-between">
        <b>{labels[a.kind]}</b>
        <time>
          {month(a.date)}
          {a.end &&
            " – " +
              (a.end.slice(0, 4) === a.date.slice(0, 4)
                ? a.end.slice(5, 7)
                : month(a.end))}
        </time>
      </span>
      <span className={award ? "pf-between" : ""}>
        <strong>{nameOf(a)}</strong>
        <small>{meta.filter(Boolean).join(" · ")}</small>
      </span>
    </button>
  );
}
export function PortfolioEditor() {
  const portfolio = usePortfolio(true);
  const { items, student, terms } = portfolio;
  const board = useRef<HTMLDivElement>(null);
  const [scroll, setScroll] = useState({ position: 0, limit: 0, width: 100 });
  useEffect(() => {
    const el = board.current!;
    function sync() {
      const limit = el.scrollWidth - el.clientWidth;
      setScroll({
        position: Math.round(el.scrollLeft),
        limit,
        width:
          (100 *
            (el.clientWidth -
              parseFloat(getComputedStyle(el).paddingInlineStart) * 2)) /
          el.scrollWidth,
      });
    }
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    el.addEventListener("scroll", sync);
    return () => {
      observer.disconnect();
      el.removeEventListener("scroll", sync);
    };
  }, []);
  const [filter, setFilter] = useState<Filter>("all");
  const [focus, setFocus] = useState("");
  const [form, setForm] = useState<Activity>();
  const [target, setTarget] = useState<Activity>();
  const [error, setError] = useState("");
  const closePanel = useCallback(() => setFocus(""), []);
  const detail = items.find((a) => a.id === focus);
  function add(term = student.currentTerm, projectId?: string) {
    setError("");
    setForm({
      id: "",
      term,
      title: "",
      date: "",
      kind: projectId ? "award" : filter === "all" ? "project" : filter,
      projectId,
    });
  }
  // 서버에 저장·삭제한다. 실패하면 창을 닫지 않고 오류 문구를 보여 준다.
  async function commit(run: () => Promise<unknown>) {
    try {
      await run();
    } catch (e) {
      setError(toApiError(e).message);
      return false;
    }
    setError("");
    setTarget(undefined);
    setForm(undefined);
    return true;
  }
  return (
    <PortfolioShell
      title="내 포트폴리오"
      description={
        (student.job || student.major) +
        "　/　" +
        terms[0].year +
        " – " +
        terms.at(-1)?.year
      }
      actions={
        <>
          <Button variant="secondary" onClick={() => add()}>
            ＋ 활동 추가
          </Button>
          <ButtonLink variant="primary" href={ROUTES.PORTFOLIO_PREVIEW}>
            포트폴리오 내보내기
          </ButtonLink>
        </>
      }
    >
      {portfolio.needsProfile && (
        <Notice error>
          내 정보(이름·입학 연도)를 먼저 입력해야 활동을 저장할 수 있어요.{" "}
          <a className="advisor-text-link" href={ROUTES.PROFILE}>
            내 정보 입력
          </a>
        </Notice>
      )}
      {portfolio.status === "error" && (
        <Notice error>
          {portfolio.error}{" "}
          <button className="pf-link" onClick={() => location.reload()}>
            다시 불러오기
          </button>
        </Notice>
      )}
      {portfolio.status === "loading" && !items.length && (
        <Spinner label="활동 기록을 불러오는 중입니다…" />
      )}
      <div className="pf-between pf-filters">
        <div className="pf-row">
          {(["all", ...kinds] as Filter[]).map((k) => (
            <Button
              key={k}
              aria-pressed={filter === k}
              variant={filter === k ? "primary" : "secondary"}
              onClick={() => {
                setFilter(k);
                closePanel();
              }}
            >
              {k === "all" ? "전체" : labels[k]}　
              {items.filter((a) => k === "all" || a.kind === k).length}
            </Button>
          ))}
        </div>
        <b>{terms.length}개 학기　·　좌우로 스크롤</b>
      </div>
      <div
        ref={board}
        className="pf-board"
        tabIndex={0}
        role="region"
        aria-label="학기별 활동"
      >
        {terms.map((t) => {
          const group = items.filter(
            (a) => a.term === t.id && (filter === "all" || a.kind === filter),
          );
          const combined = filter === "all";
          const cards = group
            .filter(
              (a) => !combined || !group.some((p) => p.id === a.projectId),
            )
            .sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
          return (
            <section
              key={t.id}
              className="pf-box pf-term"
              data-current={t.id === student.currentTerm}
            >
              <header>
                <div className="pf-between">
                  <h2>{t.label}</h2>
                  <b>{group.length}건</b>
                </div>
                {t.subtitle}
              </header>
              {cards.map((a) => (
                <RecordCard
                  key={a.id}
                  item={a}
                  items={items}
                  awards={combined ? linked(a, group) : []}
                  active={focus === a.id}
                  open={() => setFocus(a.id)}
                />
              ))}
              {!cards.length && <p>해당 학기 기록이 없습니다</p>}
              <Button
                className="pf-add"
                variant="secondary"
                onClick={() => add(t.id)}
              >
                ＋ 이 학기에 활동 추가
              </Button>
            </section>
          );
        })}
      </div>
      {scroll.limit > 0 && (
        <input
          className="pf-track"
          aria-label="학기 목록 좌우 이동"
          type="range"
          min={0}
          max={scroll.limit}
          value={scroll.position}
          style={{ "--thumb": scroll.width + "%" } as React.CSSProperties}
          onChange={(e) => {
            if (board.current)
              board.current.scrollLeft = e.target.valueAsNumber;
          }}
        />
      )}
      {detail && (
        <ActivityDetail
          key={detail.id}
          item={detail}
          combined={filter === "all"}
          items={items}
          edit={setForm}
          remove={setTarget}
          connect={() => add(detail.term, detail.id)}
          close={closePanel}
        />
      )}
      {form && (
        <ActivityForm
          item={form}
          items={items}
          error={error}
          close={() => {
            setForm(undefined);
            setError("");
          }}
          save={async (a, ids) => {
            if (
              (await commit(() => saveActivity(a, ids))) &&
              !form.id &&
              !detail &&
              filter !== "all"
            )
              setFilter(a.kind);
          }}
        />
      )}
      <ConfirmDialog
        open={!!target}
        title="활동을 삭제할까요?"
        danger
        confirmLabel="삭제하기"
        onClose={() => {
          setTarget(undefined);
          setError("");
        }}
        onConfirm={async () => {
          if (
            target &&
            (await commit(() => removeActivity(target.id))) &&
            target.id === focus
          )
            setFocus("");
        }}
      >
        <div className="pf-deletion">
          {target && <strong>{nameOf(target)}</strong>}학기별 목록과 포트폴리오
          출력 내용에서 제외됩니다.
        </div>
        {error && <p role="alert">{error}</p>}
      </ConfirmDialog>
    </PortfolioShell>
  );
}
