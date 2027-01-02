import { type Activity } from "@/features/portfolio/model/activity";
import { posting, student } from "@/mocks/portfolio.mock";

export function recommend(items: Activity[], job: string, content = "") {
  const words = [job, ...content.split(/[^가-힣a-zA-Z0-9]+/)].filter(
    (w) => w.length > 1,
  );
  const score = (a: Activity) =>
    Number(!!a.selected) * 2 +
    words.reduce(
      (n, w) =>
        n +
        Number(
          [a.title, a.description, a.role]
            .join(" ")
            .toLowerCase()
            .includes(w.toLowerCase()),
        ),
      0,
    );
  const ranked = [...items].sort(
    (a, b) =>
      score(b) - score(a) || Number(!!b.selected) - Number(!!a.selected),
  );
  const projects = ranked.filter((a) => a.kind === "project").slice(0, 2);
  const awards = ranked
    .filter(
      (a) =>
        a.kind === "award" &&
        (!a.projectId || projects.some((p) => p.id === a.projectId)),
    )
    .slice(0, 2);
  return [
    ...projects,
    ...awards,
    ...ranked.filter((a) => a.kind === "certificate").slice(0, 2),
  ].map((a) => a.id);
}
export function analyze(url: string, body: string) {
  if (!body.trim() && url === posting.url) return posting;
  const lines = body.trim().split("\n");
  return {
    url,
    title: lines[0]?.slice(0, 60) || new URL(url).hostname,
    job: student.job,
    details: body.trim()
      ? { "입력한 공고": body }
      : {
          링크: url,
          "추천 기준":
            "외부 링크는 읽지 않습니다. 희망 직무 기준의 예시 추천입니다.",
        },
  };
}
export const numberLabel = (n: number) => String(n).padStart(2, "0");
