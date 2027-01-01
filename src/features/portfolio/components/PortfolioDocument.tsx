import type { Activity } from "../model/portfolio-mock";
import { usePortfolio } from "../model/portfolio-store";
import { numberLabel } from "../model/export";
import { month, nameOf, linked, webUrl } from "../model/activities";
import { Picture } from "./ActivityDetail";

export function PortfolioDocument({
  items,
  job,
  title,
  intro,
  page,
}: {
  items: Activity[];
  job: string;
  title: string;
  intro: string;
  page: number;
}) {
  const { student } = usePortfolio();
  const projects = items.filter((a) => a.kind === "project");
  const awards = items.filter((a) => a.kind === "award"),
    certs = items.filter((a) => a.kind === "certificate");
  const pages = [undefined, ...projects];
  return (
    <div className="pf-pages">
      {pages.map((p, i) => {
        const count = numberLabel(i + 1) + "　/　" + numberLabel(pages.length);
        return (
          <article
            className="pf-paper"
            data-visible={page === i}
            key={p?.id ?? "cover"}
          >
            <header className="pf-between">
              <b>
                {student.name}　/　{job}
              </b>
              <span>PORTFOLIO　{count}</span>
            </header>
            {p ? (
              <>
                <b>PROJECT　{numberLabel(i)}</b>
                <h2>{p.title}</h2>
                <p>
                  {month(p.date)} – {p.end && month(p.end)}　/　{p.team}　/　
                  {p.role}
                </p>
                {!!p.photos?.length && (
                  <div className="pf-photos">
                    {p.photos.map((photo, j) => (
                      <Picture key={j} photo={photo} index={j} />
                    ))}
                  </div>
                )}
                <dl>
                  {Object.entries({
                    문제: p.problem,
                    "내가 바꾼 점": p.description,
                    "확인한 결과": p.result,
                  }).map(
                    ([k, v]) =>
                      v && (
                        <div key={k}>
                          <dt>{k}</dt>
                          <dd>{v}</dd>
                        </div>
                      ),
                  )}
                </dl>
                <div className="pf-related">
                  {[p.link, p.file?.src].map(
                    (link, j) =>
                      webUrl(link) && (
                        <p key={j}>
                          관련 자료　
                          <a href={webUrl(link)}>{j ? p.file?.name : link}</a>
                        </p>
                      ),
                  )}
                  {linked(p, awards).map((a) => (
                    <p key={a.id}>
                      {nameOf(a)} · {month(a.date)}
                    </p>
                  ))}
                </div>
              </>
            ) : (
              <>
                <h2>{title}</h2>
                <p>
                  <strong>{student.name}</strong>　{student.school}{" "}
                  {student.major}　·　{student.email}
                </p>
                <p>{intro}</p>
                {!!projects.length && <h3>대표 프로젝트</h3>}
                {projects.map((a, j) => (
                  <section key={a.id}>
                    {a.photos?.[0] && <Picture photo={a.photos[0]} index={j} />}
                    <div>
                      <h4>{a.title}</h4>
                      <b>
                        {a.role}　·　{a.team}
                      </b>
                      <p>
                        {a.description?.slice(0, 85)}
                        {(a.description?.length ?? 0) > 85 ? "…" : ""}
                      </p>
                    </div>
                    <b>{numberLabel(j + 2)}쪽</b>
                  </section>
                ))}
                <div className="pf-pair">
                  {[awards, certs].map(
                    (list, j) =>
                      !!list.length && (
                        <div key={j}>
                          <h3>{j ? "자격증" : "수상 내역"}</h3>
                          {list.map((a) => (
                            <p key={a.id}>{nameOf(a)}</p>
                          ))}
                        </div>
                      ),
                  )}
                </div>
              </>
            )}
            <footer className="pf-between">
              <span>
                {student.name}　·　{student.email}
              </span>
              <b>{count}</b>
            </footer>
          </article>
        );
      })}
    </div>
  );
}
