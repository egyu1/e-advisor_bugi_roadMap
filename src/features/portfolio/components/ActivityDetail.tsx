import { useEffect, useRef, type ReactNode } from "react";
import { Button } from "@/components/ui";
import { entryName, linked, nameOf, termOf, webUrl } from "../model/activities";
import { labels, type Activity, type Photo } from "../model/portfolio-mock";

export function Overlay({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog ref={ref} aria-label={title} onCancel={close} className="pf-modal">
      {children}
    </dialog>
  );
}
export function Picture({
  photo,
  index,
  compact = false,
}: {
  photo: Photo;
  index: number;
  compact?: boolean;
}) {
  return (
    <figure>
      <div
        className="pf-photo"
        role="img"
        aria-label={photo.caption || "결과물 사진 " + (index + 1)}
        style={
          photo.src ? { backgroundImage: "url(" + photo.src + ")" } : undefined
        }
      >
        {!photo.src && (compact ? photo.caption : "결과물 사진 " + (index + 1))}
      </div>
      <figcaption>{photo.caption}</figcaption>
    </figure>
  );
}
const displayDate = (date?: string) => date?.replaceAll("-", ".");
function DetailFields({ a, items }: { a: Activity; items: Activity[] }) {
  const url = webUrl(a.link);
  return (
    <div className="pf-fields">
      <div>
        <small>활동 학기</small>
        <strong>{termOf(a)}</strong>
      </div>
      {a.kind === "project" ? (
        <>
          <div>
            <small>프로젝트명</small>
            <strong>{a.title}</strong>
          </div>
          <div className="pf-half">
            <small>시작일</small>
            <strong>{displayDate(a.date)}</strong>
          </div>
          <div className="pf-half">
            <small>종료일</small>
            <strong>{displayDate(a.end)}</strong>
          </div>
          <div className="pf-half">
            <small>담당 역할</small>
            <strong>{a.role}</strong>
          </div>
          <div className="pf-half">
            <small>팀 규모</small>
            <strong>{a.team}</strong>
          </div>
          <div>
            <small>주요 기여</small>
            <p>
              {[a.problem, a.description, a.result]
                .filter(Boolean)
                .join("\n\n")}
            </p>
          </div>
        </>
      ) : a.kind === "award" ? (
        <>
          <div>
            <small>대회명</small>
            <strong>{a.title}</strong>
          </div>
          <div className="pf-half">
            <small>상명 / 등급</small>
            <strong>{a.prize}</strong>
          </div>
          <div className="pf-half">
            <small>수상일</small>
            <strong>{displayDate(a.date)}</strong>
          </div>
          <div className="pf-half">
            <small>주최 기관</small>
            <strong>{a.organizer}</strong>
          </div>
          <div className="pf-half">
            <small>수상 구분</small>
            <strong>{a.team}</strong>
          </div>
          <div>
            <small>출품작</small>
            <strong>{entryName(a, items) || "출품작 없음"}</strong>
          </div>
          <div>
            <small>수상 내용</small>
            <strong>{a.description}</strong>
          </div>
        </>
      ) : (
        <>
          <div>
            <small>자격증명</small>
            <strong>{a.title}</strong>
          </div>
          <div>
            <small>발급 기관</small>
            <strong>{a.organizer}</strong>
          </div>
          <div className="pf-half">
            <small>취득일</small>
            <strong>{displayDate(a.date)}</strong>
          </div>
          <div className="pf-half">
            <small>유효 기간</small>
            <strong>{displayDate(a.expires) || "만료일 없음"}</strong>
          </div>
          {a.number && (
            <div>
              <small>자격번호</small>
              <strong>{a.number}</strong>
            </div>
          )}
          {url && (
            <div>
              <small>증빙 링크</small>
              <a href={url} target="_blank" rel="noreferrer">
                {url}
              </a>
            </div>
          )}
        </>
      )}
    </div>
  );
}
export function ActivityDetail({
  item: a,
  items,
  close,
  edit,
  remove,
  connect,
  combined,
}: {
  item: Activity;
  items: Activity[];
  close: () => void;
  edit: (item: Activity) => void;
  remove: (item: Activity) => void;
  connect: () => void;
  combined: boolean;
}) {
  const project = a.kind === "project",
    awards = linked(a, items);
  const url = webUrl(a.link);
  const integrated = project && combined;
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = panel.current!;
    const trigger = document.activeElement;
    el.focus({ preventScroll: true });
    document
      .querySelector(".pf-record[aria-pressed=true]")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape" && !document.querySelector("dialog[open]"))
        close();
    }
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("keydown", escape);
      if (
        trigger instanceof HTMLElement &&
        trigger.isConnected &&
        el.contains(document.activeElement)
      )
        trigger.focus({ preventScroll: true });
    };
  }, [close]);
  return (
    <aside ref={panel} tabIndex={-1} className="pf-side" aria-label={nameOf(a)}>
      <header className="pf-between">
        <div>
          <b>
            {integrated
              ? termOf(a) + "　/　프로젝트"
              : labels[a.kind] + " 상세"}
          </b>
          <h2>{nameOf(a)}</h2>
        </div>
        <button aria-label="닫기" onClick={close}>
          ×
        </button>
      </header>
      <div className="pf-scroll">
        {integrated ? (
          <dl>
            <dt>참여 기간</dt>
            <dd>
              {displayDate(a.date)} – {displayDate(a.end)}
            </dd>
            <dt>담당 역할</dt>
            <dd>
              {a.role}　·　{a.team}
            </dd>
            <dt>주요 기여</dt>
            <dd>{a.description}</dd>
          </dl>
        ) : (
          <DetailFields a={a} items={items} />
        )}
        {project && (
          <>
            {!!a.photos?.length && (
              <>
                <b>결과물 사진</b>
                <div className="pf-photos">
                  {a.photos.map((p, i) => (
                    <Picture compact key={i} photo={p} index={i} />
                  ))}
                </div>
              </>
            )}
            {a.file && (
              <div className="pf-resources">
                <b>첨부파일</b>
                <a
                  href={a.file.src}
                  download={a.file.name}
                  target="_blank"
                  rel="noreferrer"
                >
                  {a.file.name}
                </a>
              </div>
            )}
            {url && (
              <div className="pf-resources">
                <b>결과물 링크</b>
                <a href={url} target="_blank" rel="noreferrer">
                  {url}
                </a>
              </div>
            )}
          </>
        )}
        {integrated && (
          <>
            <hr />
            <div className="pf-between">
              <h3>
                연결한 수상 내역　<span>{awards.length}건</span>
              </h3>
              <Button variant="secondary" onClick={connect}>
                ＋ 수상 연결
              </Button>
            </div>
            {awards.map((x, i) => (
              <div className="pf-box pf-between" key={x.id}>
                <div>
                  <b>{nameOf(x)}</b>
                  {i === 0 && <b className="pf-primary-award">대표</b>}
                  <p>
                    {displayDate(x.date)} · {x.organizer} · {x.team}
                  </p>
                </div>
                <div className="pf-row">
                  <button onClick={() => edit(x)}>수정</button>
                  <button className="text-danger" onClick={() => remove(x)}>
                    삭제
                  </button>
                </div>
              </div>
            ))}
          </>
        )}
      </div>
      <footer className="pf-between">
        <Button variant="danger" onClick={() => remove(a)}>
          {integrated && "프로젝트 "}삭제
        </Button>
        <div className="pf-row">
          <Button variant="secondary" onClick={close}>
            닫기
          </Button>
          <Button onClick={() => edit(a)}>
            {integrated ? "프로젝트 수정" : "수정하기"}
          </Button>
        </div>
      </footer>
    </aside>
  );
}
