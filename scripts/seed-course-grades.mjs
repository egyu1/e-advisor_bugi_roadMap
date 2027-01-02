// 강의계획서 자료(courses.json)에서 과목 대상 학년과 선수과목 관계를 읽어 DB에 넣는다.
//   node scripts/seed-course-grades.mjs <courses.json 경로> [--apply]
// --apply 없이 실행하면 넣을 내용만 출력한다(dry run).
// 원본 파일은 학교 자료라 레포에 넣지 않고 경로로만 읽는다.
//
// - courses.target_grade: "대상 학년"(1~4학년, 전학년은 NULL)
// - courses.prerequisite_note: 선수과목 안내 원문(500자)
// - course_prerequisites: 안내 문장에 나온 과목 중 DB에 있는 과목만 연결.
//   "필수", "반드시"가 적힌 안내는 required, 그 밖은 recommended.
//   이미 있는 관계는 건드리지 않고 없는 것만 추가한다.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const [file, flag] = process.argv.slice(2);
if (!file) {
  console.error("사용법: node scripts/seed-course-grades.mjs <courses.json 경로> [--apply]");
  process.exit(1);
}
const apply = flag === "--apply";
const root = resolve(import.meta.dirname, "..");
process.loadEnvFile(resolve(root, ".env.local"));
const { createClient } = createRequire(resolve(root, "package.json"))("@supabase/supabase-js");
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

const source = JSON.parse(readFileSync(file, "utf8"));
const { data: courses, error } = await db.from("courses").select("id, name, target_grade, prerequisite_note");
if (error) throw new Error(error.message);
const byId = new Map(courses.map((c) => [c.id, c]));

const norm = (s) => s.toLowerCase().replace(/\(.*?\)/g, "").replace(/[\s·&/,.\-]/g, "");

// 안내 문장에서 과목을 찾을 때 쓰는 이름 → 과목 코드. DB 과목명 + 안내에 자주 나오는 다른 이름.
const ALIASES = {
  자료구조론: "자료구조",
  데이터베이스론: "데이터베이스",
  운영체제론: "운영체제",
  객체지향1: "객체지향언어1",
  객체지향2: "객체지향언어2",
  객체지향프로그래밍2: "객체지향언어2",
  객체지향언어2자바: "객체지향언어2",
  자바: "객체지향언어2",
  java: "객체지향언어2",
  c언어과목: "컴퓨터프로그래밍",
  c언어프로그래밍기초: "컴퓨터프로그래밍",
};
// "프로그래밍 언어(C/C++)"처럼 언어 능력을 뜻하는 말은 프로그래밍언어론 과목으로 보지 않는다(별칭 없음).

// 문장 해석으로는 틀리게 잡히는 관계(검토 후 제외): "선수 과목 이름 > 과목 이름"
const EXCLUDE = new Set([
  "가상현실>가상현실 애니메이션 캡스톤디자인", // "가상현실 콘텐츠 제작 관련 교과목"이라는 일반 안내
  "알고리즘>컴퓨터비젼", // "고전적 컴퓨터비전 알고리즘"이라는 수업 내용 설명
]);
// 한 문장에 필수와 권장이 섞인 경우의 구분
const KIND_OVERRIDE = { "소프트웨어공학>설계패턴": "recommended" }; // "필수는 아니나 도움이 됨"
// "객체지향언어1/2"처럼 줄여 쓴 것
const EXTRA = [["객체지향언어2", "컴파일러", "recommended"]];
const nameToId = new Map();
for (const c of courses) nameToId.set(norm(c.name), c.id);
for (const [alias, name] of Object.entries(ALIASES)) {
  const id = nameToId.get(norm(name));
  if (id) nameToId.set(norm(alias), id);
}
// 긴 이름부터 찾고, 찾은 부분은 지워서 "웹프로그래밍기초" 안의 "웹프로그래밍" 같은 중복 일치를 막는다
const names = [...nameToId.keys()].filter((n) => n.length >= 2).sort((a, b) => b.length - a.length);

function parsePrerequisites(courseId, note) {
  if (!note || /^(-?na|없음\.?|-)$/i.test(note.trim())) return [];
  let text = norm(note);
  const found = [];
  for (const n of names) {
    if (!text.includes(n)) continue;
    const id = nameToId.get(n);
    text = text.split(n).join("|");
    if (id !== courseId && !found.includes(id)) found.push(id);
  }
  // "없음. (논리회로 … 도움이 됨)" 처럼 없음으로 시작하면 모두 권장
  const required = /필수|반드시/.test(note) && !/^없음/.test(note.trim());
  return found.map((id) => ({ course_id: courseId, prerequisite_id: id, kind: required ? "required" : "recommended" }));
}
const edgeKey = (e) => `${byId.get(e.prerequisite_id).name}>${byId.get(e.course_id).name}`;
const idOf = (name) => nameToId.get(norm(name));

const grade = (target) => {
  const m = /^([1-4])학년$/.exec((target ?? "").trim());
  return m ? Number(m[1]) : null;
};

const updates = [];
const edges = [];
const missing = [];
for (const s of source) {
  const course = byId.get(s.course_code);
  if (!course) {
    missing.push(`${s.course_code} ${s.name}`);
    continue;
  }
  const note = (s.prerequisite ?? "").replace(/\s+/g, " ").trim().slice(0, 500) || null;
  const targetGrade = grade(s.target);
  if (course.target_grade !== targetGrade || course.prerequisite_note !== note) {
    updates.push({ id: course.id, name: course.name, target_grade: targetGrade, prerequisite_note: note });
  }
  edges.push(...parsePrerequisites(course.id, note));
}
for (const [pre, course, kind] of EXTRA) {
  if (idOf(pre) && idOf(course)) edges.push({ course_id: idOf(course), prerequisite_id: idOf(pre), kind });
}
for (let i = edges.length - 1; i >= 0; i--) {
  const key = edgeKey(edges[i]);
  if (EXCLUDE.has(key)) edges.splice(i, 1);
  else if (KIND_OVERRIDE[key]) edges[i].kind = KIND_OVERRIDE[key];
}

const { data: existing, error: edgeError } = await db.from("course_prerequisites").select("course_id, prerequisite_id");
if (edgeError) throw new Error(edgeError.message);
const have = new Set(existing.map((e) => `${e.course_id}>${e.prerequisite_id}`));
const newEdges = edges.filter((e) => !have.has(`${e.course_id}>${e.prerequisite_id}`));

const gradeCount = updates.reduce((m, u) => ((m[u.target_grade ?? "전학년"] = (m[u.target_grade ?? "전학년"] ?? 0) + 1), m), {});
console.log(`과목 ${source.length}개 중 DB에 없는 과목 ${missing.length}개${missing.length ? `: ${missing.join(", ")}` : ""}`);
console.log(`학년·안내 갱신 ${updates.length}개`, gradeCount);
console.log(`선수 관계 ${edges.length}개 (새로 추가 ${newEdges.length}개)`);
for (const e of newEdges) {
  console.log(`  ${byId.get(e.prerequisite_id).name} → ${byId.get(e.course_id).name}${e.kind === "required" ? " (필수)" : ""}`);
}
const unmatched = source.filter((s) => {
  const note = (s.prerequisite ?? "").trim();
  return note && !/^(-?na|없음\.?|-)$/i.test(note) && !edges.some((e) => e.course_id === s.course_code);
});
if (unmatched.length) {
  console.log("연결할 과목을 찾지 못한 안내(화면에는 원문으로 표시):");
  for (const s of unmatched) console.log(`  ${s.name}: ${s.prerequisite.replace(/\s+/g, " ").slice(0, 80)}`);
}

if (!apply) {
  console.log("\n(dry run) 실제로 넣으려면 --apply 를 붙여 다시 실행하세요.");
  process.exit(0);
}
for (const u of updates) {
  const { error: e } = await db
    .from("courses")
    .update({ target_grade: u.target_grade, prerequisite_note: u.prerequisite_note })
    .eq("id", u.id);
  if (e) throw new Error(`${u.id}: ${e.message}`);
}
if (newEdges.length) {
  const { error: e } = await db.from("course_prerequisites").insert(newEdges);
  if (e) throw new Error(e.message);
}
console.log(`\n적용 완료: 과목 ${updates.length}개 갱신, 선수 관계 ${newEdges.length}개 추가`);
