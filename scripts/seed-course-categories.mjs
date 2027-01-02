// 강의계획서 자료(courses.json)의 이수구분을 courses.track_rules 에 넣는다.
//   node scripts/seed-course-categories.mjs <courses.json 경로> [--apply]
// --apply 없이 실행하면 바꿀 내용만 출력한다(dry run).
// 원본 파일은 학교 자료라 레포에 넣지 않고 경로로만 읽는다.
//
// 규칙(팀장 결정 2027-01-02, 나중에 다시 확인하고 필요하면 고친다)
// - 강의계획서 credit_type("3학점_전공필수")의 이수구분을 모든 학번에 같게 적용한다.
//   전공필수 → major_required, 전공선택 → major_elective, 전공기초 → major_elective(졸업요건에 칸이 없어 임시),
//   교양 → general, 일반선택 → other.
// - 트랙 전용 과목(코드 V021~V024, src/lib/tracks.ts)이 전공필수면: 그 트랙 학생에게는 전공필수,
//   다른 트랙 학생에게는 전공선택으로 넣는다. 졸업요건의 전공필수가 트랙별이기 때문이다.
//   (강의계획서에서 전공필수인 과목은 공통 과목 1개를 빼면 모두 트랙 전용 과목이다.)
// - 이 스크립트가 만든 항목(source: "syllabus")만 바꾼다. 사람이 따로 넣은 항목은 그대로 둔다.
// - 학생별 판단 로직은 src/lib/categories.ts 에 있다.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const [file, flag] = process.argv.slice(2);
if (!file) {
  console.error("사용법: node scripts/seed-course-categories.mjs <courses.json 경로> [--apply]");
  process.exit(1);
}
const apply = flag === "--apply";
const root = resolve(import.meta.dirname, "..");
process.loadEnvFile(resolve(root, ".env.local"));
const { createClient } = createRequire(resolve(root, "package.json"))("@supabase/supabase-js");
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

const NAMES = { major_required: "전공필수", major_elective: "전공선택", general: "교양", other: "일반선택" };
const TRACK_BY_CODE_PREFIX = { V021: "mobile", V022: "data", V023: "vr", V024: "web" };
const TRACK_NAMES = { mobile: "모바일", data: "빅데이터", vr: "VR", web: "웹" };

export function categoryFromSyllabus(creditType) {
  if (typeof creditType !== "string") return null;
  if (creditType.includes("전공필수")) return "major_required";
  if (creditType.includes("전공선택") || creditType.includes("전공기초")) return "major_elective";
  if (creditType.includes("교양")) return "general";
  if (creditType.includes("일반선택")) return "other";
  return null;
}

// 과목 하나의 강의계획서 기준 규칙
export function syllabusRules(courseId, category) {
  const trackId = TRACK_BY_CODE_PREFIX[courseId.slice(0, 4)];
  if (trackId && category === "major_required") {
    return [
      { trackId, category: "major_required", source: "syllabus" },
      { category: "major_elective", source: "syllabus" },
    ];
  }
  return [{ category, source: "syllabus" }];
}

function describe(rules) {
  if (!rules.length) return "(없음)";
  return rules
    .map((r) => {
      if (r.trackId) return (TRACK_NAMES[r.trackId] ?? r.trackId) + " 트랙 " + NAMES[r.category];
      return (rules.length > 1 ? "다른 트랙 " : "") + NAMES[r.category];
    })
    .join(", ");
}

const fromSyllabus = (r) => r && r.source === "syllabus";
// DB(jsonb)는 키 순서를 바꿔 저장하므로 비교할 때 키를 정렬한다
const sameRules = (a, b) =>
  JSON.stringify(a.map((r) => Object.entries(r).sort())) === JSON.stringify(b.map((r) => Object.entries(r).sort()));

const source = JSON.parse(readFileSync(file, "utf8"));
const { data: courses, error } = await db.from("courses").select("id, name, track_rules");
if (error) throw new Error(error.message);
const byId = new Map(courses.map((c) => [c.id, c]));

const updates = [];
const missing = [];
const unknown = [];
const tally = {};
for (const s of source) {
  const course = byId.get(s.course_code);
  if (!course) {
    missing.push(`${s.course_code} ${s.name}`);
    continue;
  }
  const category = categoryFromSyllabus(s.credit_type);
  if (!category) {
    unknown.push(`${course.id} ${course.name}: ${s.credit_type}`);
    continue;
  }
  const wanted = syllabusRules(course.id, category);
  const key = String(s.credit_type).replace(/^\d+(\.\d+)?학점_?/, "") + " → " + describe(wanted);
  tally[key] = (tally[key] ?? 0) + 1;

  const rules = Array.isArray(course.track_rules) ? course.track_rules : [];
  const current = rules.filter(fromSyllabus);
  if (sameRules(current, wanted)) continue;
  const next = [...rules.filter((r) => !fromSyllabus(r)), ...wanted];
  updates.push({ id: course.id, name: course.name, from: describe(current), to: describe(wanted), track_rules: next });
}

console.log(`원본 ${source.length}과목, DB ${courses.length}과목`);
console.log("이수구분 매핑:");
for (const [k, n] of Object.entries(tally)) console.log(`  ${k}: ${n}과목`);
if (missing.length) console.log(`DB에 없는 과목 ${missing.length}개:`, missing.join(", "));
if (unknown.length) console.log(`이수구분을 읽지 못한 과목 ${unknown.length}개:`, unknown.join(", "));
console.log(`바꿀 과목 ${updates.length}개`);
for (const u of updates) console.log(`  ${u.id} ${u.name}: ${u.from} → ${u.to}`);

if (!apply) {
  console.log("\n미리보기입니다. DB에 쓰려면 --apply 를 붙이세요.");
  process.exit(0);
}
for (const u of updates) {
  const { error: updateError } = await db.from("courses").update({ track_rules: u.track_rules }).eq("id", u.id);
  if (updateError) throw new Error(`${u.id}: ${updateError.message}`);
}
console.log(`완료: ${updates.length}과목의 이수구분을 넣었습니다.`);
