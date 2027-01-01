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
export function Picture({ photo, index }: { photo: Photo; index: number }) {
  return (
    <figure>
      <div
        className="pf-photo"
        role="img"
        aria-label={photo.caption}
        style={
          photo.src ? { backgroundImage: "url(" + photo.src + ")" } : undefined
        }
      >
        {!photo.src && "결과물 사진 " + (index + 1)}
      </div>
      <figcaption>{photo.caption}</figcaption>
    </figure>
  );
}
export function ActivityDetail({
  item: a,
  items,
  close,
  edit,
  remove,
  connect,
}: {
  item: Activity;
  items: Activity[];
  close: () => void;
  edit: (item: Activity) => void;
  remove: (item: Activity) => void;
  connect: () => void;
}) {
  const project = a.kind === "project",
    awards = linked(a, items);
  const url = webUrl(a.link);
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
            {project ? termOf(a) + "　/　프로젝트" : labels[a.kind] + " 상세"}
          </b>
          <h2>{nameOf(a)}</h2>
        </div>
        <button aria-label="닫기" onClick={close}>
          ×
        </button>
      </header>
      <div className="pf-scroll">
        {project ? (
          <>
            <dl>
              <dt>참여 기간</dt>
              <dd>
                {a.date} – {a.end}
              </dd>
              <dt>담당 역할</dt>
              <dd>
                {a.role}　·　{a.team}
              </dd>
              <dt>주요 기여</dt>
              <dd>{a.description}</dd>
            </dl>
            {!!a.photos?.length && (
              <>
                <b>결과물 사진</b>
                <div className="pf-photos">
                  {a.photos.map((p, i) => (
                    <Picture key={i} photo={p} index={i} />
                  ))}
                </div>
              </>
            )}
            {a.file && (
              <p>
                첨부파일　
                <a
                  href={a.file.src}
                  download={a.file.name}
                  target="_blank"
                  rel="noreferrer"
                >
                  {a.file.name}
                </a>
              </p>
            )}
            {url && (
              <p>
                결과물 링크　
                <a href={url} target="_blank" rel="noreferrer">
                  {url}
                </a>
              </p>
            )}
            <hr />
            <div className="pf-between">
              <h3>연결한 수상 내역　{awards.length}건</h3>
              <Button variant="secondary" onClick={connect}>
                ＋ 수상 연결
              </Button>
            </div>
            {awards.map((x, i) => (
              <div className="pf-box pf-between" key={x.id}>
                <div>
                  <b>{nameOf(x)}</b>
                  {i === 0 && "　대표"}
                  <p>
                    {x.date} · {x.organizer} · {x.team}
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
        ) : (
          <div className="pf-stack">
            {Object.entries({
              "활동 학기": termOf(a),
              ...(a.kind === "award"
                ? {
                    대회명: a.title,
                    "상명 / 등급": a.prize,
                    수상일: a.date,
                    "주최 기관": a.organizer,
                    "수상 구분": a.team,
                    출품작: entryName(a, items),
                    "수상 내용": a.description,
                  }
                : {
                    자격증명: a.title,
                    "발급 기관": a.organizer,
                    취득일: a.date,
                    "유효 기간": a.expires || "만료일 없음",
                    자격번호: a.number,
                  }),
            }).map(
              ([k, v]) =>
                v && (
                  <div key={k}>
                    <small>{k}</small>
                    <strong>{v}</strong>
                  </div>
                ),
            )}
            {url && (
              <div>
                <small>증빙 링크</small>
                <a href={url} target="_blank" rel="noreferrer">
                  {url}
                </a>
              </div>
            )}
          </div>
        )}
      </div>
      <footer className="pf-between">
        <Button variant="danger" onClick={() => remove(a)}>
          {project && "프로젝트 "}삭제
        </Button>
        <div className="pf-row">
          <Button variant="secondary" onClick={close}>
            닫기
          </Button>
          <Button onClick={() => edit(a)}>
            {project ? "프로젝트 수정" : "수정하기"}
          </Button>
        </div>
      </footer>
    </aside>
  );
}
