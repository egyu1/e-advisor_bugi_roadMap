// 강의계획서 데이터(courses.jsonl)를 Supabase courses / course_embeddings 형식으로 변환·적재한다.
//
// 데이터 파일은 학교 자료라 저장소에 넣지 않는다. 경로를 인자로 받는다.
//
// 사용법 (프로젝트 루트에서):
//   node scripts/load-courses.mjs <courses.jsonl 경로>                 미리보기만(DB에 쓰지 않음)
//   node scripts/load-courses.mjs <courses.jsonl 경로> --out <파일>     변환 결과를 JSON 파일로 저장
//   node scripts/load-courses.mjs <courses.jsonl 경로> --apply          DB에 적재
//
// 적재 규칙
// - courses: id 기준 upsert(있으면 갱신). 삭제는 하지 않는다.
// - course_embeddings: 해당 과목의 청크가 하나도 없을 때만 넣는다(재실행해도 중복되지 않음).
//   이미 청크가 있는 과목은 건너뛴다. 청크 교체(삭제 후 재삽입)는 이 스크립트에서 하지 않는다.
// - model, embedding 은 NULL 로 둔다(임베딩 단계에서 둘을 함께 채움).
// - 학기 20261 -> 2026-1. 2026년 자료이므로 offerings.confirmed=false.
// - 분반·수업 시간은 합본 자료라 추측하지 않는다(section=null, times=[]).
// - 교수명 등 개인 관련 필드는 적재하지 않는다.

import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

function parseArgs(argv) {
  const args = { input: null, apply: false, out: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--apply") args.apply = true;
    else if (a === "--out") args.out = argv[++i];
    else if (!a.startsWith("--") && !args.input) args.input = a;
    else throw new Error(`알 수 없는 인자: ${a}`);
  }
  if (!args.input) throw new Error("courses.jsonl 경로를 인자로 주세요.");
  return args;
}

// "20261" -> "2026-1"
export function toTerm(raw) {
  const m = /^(\d{4})([12])$/.exec(String(raw).trim());
  if (!m) throw new Error(`학기 형식 오류: ${raw}`);
  return `${m[1]}-${m[2]}`;
}

// "3학점_전공선택" -> 3
export function toCredits(creditType) {
  const m = /^(\d+(?:\.\d+)?)학점/.exec(String(creditType).trim());
  if (!m) throw new Error(`학점 형식 오류: ${creditType}`);
  return Number(m[1]);
}

function clean(s) {
  return typeof s === "string" ? s.trim() : "";
}

// "3학점_전공필수" -> track_rules (scripts/seed-course-categories.mjs 와 같은 규칙, 전공기초는 임시로 전공선택)
// 트랙 전용 과목(V021~V024)의 전공필수는 그 트랙만 전공필수, 다른 트랙은 전공선택.
const TRACK_BY_CODE_PREFIX = { V021: "mobile", V022: "data", V023: "vr", V024: "web" };
export function syllabusRules(courseId, creditType) {
  const t = String(creditType ?? "");
  const category = t.includes("전공필수") ? "major_required"
    : t.includes("전공선택") || t.includes("전공기초") ? "major_elective"
    : t.includes("교양") ? "general"
    : t.includes("일반선택") ? "other"
    : null;
  if (!category) return [];
  const trackId = TRACK_BY_CODE_PREFIX[courseId.slice(0, 4)];
  if (trackId && category === "major_required") {
    return [
      { trackId, category: "major_required", source: "syllabus" },
      { category: "major_elective", source: "syllabus" },
    ];
  }
  return [{ category, source: "syllabus" }];
}

export function transform(row) {
  const md = row.metadata ?? {};
  const id = clean(md.course_code) || clean(row.id);
  const name = clean(md.name);
  if (!id || !name) throw new Error(`id 또는 과목명 없음: ${JSON.stringify(row.id)}`);

  const terms = [...new Set((md.terms ?? []).map(toTerm))].sort();
  const overviewParts = [clean(md.overview), clean(md.goal) && `수업 목표: ${clean(md.goal)}`].filter(Boolean);

  const course = {
    id,
    name,
    credits: toCredits(md.credit_type),
    offerings: terms.map((term) => ({ term, section: null, confirmed: false, times: [] })),
    // 강의계획서 이수구분(scripts/seed-course-categories.mjs 와 같은 규칙).
    // 주의: upsert 라 다시 실행하면 사람이 따로 넣은 항목이 지워진다. 그 뒤에는 seed-course-categories 를 쓴다.
    track_rules: syllabusRules(id, md.credit_type),
    skills: [],
    overview: overviewParts.join("\n\n") || null,
    keywords: [],
  };

  const sourceTitle = `${name} 강의계획서 (2026학년도)`;
  const chunks = [];

  const outcomes = (md.learning_outcomes ?? []).map(clean).filter(Boolean);
  const summary = [
    `과목명: ${name}`,
    clean(md.overview) && `과목 개요: ${clean(md.overview)}`,
    clean(md.goal) && `수업 목표: ${clean(md.goal)}`,
    outcomes.length > 0 && `학습 성과:\n${outcomes.map((o) => `- ${o}`).join("\n")}`,
  ].filter(Boolean);
  if (summary.length > 1) {
    chunks.push({ course_id: id, source_title: sourceTitle, source_url: null, week: null, content: summary.join("\n") });
  }

  for (const entry of md.weekly ?? []) {
    const [week, text] = entry;
    const body = clean(text);
    if (!Number.isInteger(week) || week <= 0 || !body) continue;
    chunks.push({ course_id: id, source_title: sourceTitle, source_url: null, week, content: `${name} ${week}주차: ${body}` });
  }

  return { course, chunks };
}

function loadRows(path) {
  return readFileSync(path, "utf8")
    .split(/\r?\n/)
    .filter((l) => l.trim())
    .map((l, i) => {
      try {
        return JSON.parse(l);
      } catch {
        throw new Error(`${i + 1}번째 줄 JSON 파싱 실패`);
      }
    });
}

async function apply(courses, chunks) {
  process.loadEnvFile(resolve(".env.local"));
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error(".env.local 에 Supabase 환경변수가 없습니다.");

  const { createClient } = await import("@supabase/supabase-js");
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  const { error: upsertError } = await db.from("courses").upsert(courses, { onConflict: "id" });
  if (upsertError) throw new Error(`courses upsert 실패: ${upsertError.code} ${upsertError.message}`);
  console.log(`courses upsert: ${courses.length}개`);

  const { data: existing, error: selError } = await db
    .from("course_embeddings")
    .select("course_id")
    .in("course_id", courses.map((c) => c.id));
  if (selError) throw new Error(`course_embeddings 조회 실패: ${selError.code} ${selError.message}`);
  const has = new Set((existing ?? []).map((r) => r.course_id));

  const toInsert = chunks.filter((c) => !has.has(c.course_id));
  const skippedCourses = new Set(chunks.filter((c) => has.has(c.course_id)).map((c) => c.course_id));
  for (let i = 0; i < toInsert.length; i += 200) {
    const { error } = await db.from("course_embeddings").insert(toInsert.slice(i, i + 200));
    if (error) throw new Error(`course_embeddings insert 실패: ${error.code} ${error.message}`);
  }
  console.log(`course_embeddings insert: ${toInsert.length}개, 이미 청크가 있어 건너뛴 과목: ${skippedCourses.size}개`);

  const { count: courseCount } = await db.from("courses").select("*", { count: "exact", head: true });
  const { count: chunkCount } = await db.from("course_embeddings").select("*", { count: "exact", head: true });
  console.log(`DB 현재: courses ${courseCount}개, course_embeddings ${chunkCount}개`);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const rows = loadRows(args.input);
  const results = rows.map(transform);
  const courses = results.map((r) => r.course);
  const chunks = results.flatMap((r) => r.chunks);

  const ids = courses.map((c) => c.id);
  const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (dup.length) throw new Error(`중복 과목 코드: ${[...new Set(dup)].join(", ")}`);

  const byCredits = {};
  courses.forEach((c) => (byCredits[c.credits] = (byCredits[c.credits] ?? 0) + 1));
  const byTerm = {};
  courses.forEach((c) => c.offerings.forEach((o) => (byTerm[o.term] = (byTerm[o.term] ?? 0) + 1)));
  console.log(`과목 ${courses.length}개, 청크 ${chunks.length}개 (개요 ${chunks.filter((c) => c.week === null).length}, 주차 ${chunks.filter((c) => c.week !== null).length})`);
  console.log("학점 분포:", byCredits, " 학기별 개설:", byTerm);
  console.log("예시 과목:", JSON.stringify({ ...courses[0], overview: courses[0].overview?.slice(0, 80) + "…" }));
  console.log("예시 청크:", JSON.stringify(chunks.slice(0, 3).map((c) => ({ ...c, content: c.content.slice(0, 80) }))));

  if (args.out) {
    writeFileSync(args.out, JSON.stringify({ courses, chunks }, null, 2), "utf8");
    console.log(`변환 결과 저장: ${args.out}`);
  }
  if (args.apply) await apply(courses, chunks);
  else console.log("미리보기 모드입니다. DB에 쓰려면 --apply 를 붙이세요.");
}

main().catch((e) => {
  console.error(`오류: ${e.message}`);
  process.exit(1);
});
