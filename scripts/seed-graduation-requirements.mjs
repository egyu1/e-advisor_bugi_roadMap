// 팀원이 정리한 컴퓨터공학부 졸업요건(graduation_requirements.json)을 graduation_requirements 테이블에 넣는다.
// 원본 파일은 팀 Drive 에만 두고 레포에는 올리지 않는다(경로를 인자로 받음).
//
// 사용법 (프로젝트 루트에서):
//   node scripts/seed-graduation-requirements.mjs <graduation_requirements.json 경로>           미리보기만
//   node scripts/seed-graduation-requirements.mjs <graduation_requirements.json 경로> --apply   없는 행만 추가
//
// 규칙
// - 학교 코드를 팀 코드로 바꾼다: 학부 K170 → cse, 트랙 V021~V024 → mobile·data·vr·web.
// - 전공선택(major_elective)은 넣지 않는다. 학교 표준 배분일 뿐 별도 최소학점이 아니라는 원본 안내를 따른다.
// - (전공, 입학년도, 트랙, 이수구분)이 같은 행이 이미 있으면 건너뛴다(덮어쓰기·삭제 없음).

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const MAJOR_MAP = { K170: "cse" };
const TRACK_MAP = { V021: "mobile", V022: "data", V023: "vr", V024: "web" };
const CATEGORIES = new Set(["total", "general", "major_required"]);

async function main() {
  const argv = process.argv.slice(2);
  const apply = argv.includes("--apply");
  const files = argv.filter((a) => a !== "--apply");
  if (files.length !== 1) throw new Error("graduation_requirements.json 경로를 하나 넣어 주세요.");
  const source = JSON.parse(readFileSync(resolve(files[0]), "utf8"));

  const rows = [];
  let skipped = 0;
  for (const r of source) {
    if (!CATEGORIES.has(r.category)) {
      skipped += 1;
      continue;
    }
    const major = MAJOR_MAP[r.major_id];
    if (!major) throw new Error(`모르는 학부 코드: ${r.major_id}`);
    const track = r.track_id === null ? null : TRACK_MAP[r.track_id];
    if (track === undefined) throw new Error(`모르는 트랙 코드: ${r.track_id}`);
    if (!Number.isInteger(r.admission_year) || r.admission_year < 2017 || r.admission_year > 2026) {
      throw new Error(`입학년도 확인: ${r.admission_year}`);
    }
    if (typeof r.required_credits !== "number" || r.required_credits <= 0) throw new Error(`학점 확인: ${JSON.stringify(r)}`);
    if (!/^https:\/\//.test(r.source_url ?? "")) throw new Error(`출처 주소 확인: ${JSON.stringify(r)}`);
    rows.push({
      major_id: major,
      admission_year: r.admission_year,
      category: r.category,
      track_id: track,
      required_credits: r.required_credits,
      source_url: r.source_url,
    });
  }
  const key = (r) => [r.major_id, r.admission_year, r.track_id ?? "", r.category].join("|");
  if (new Set(rows.map(key)).size !== rows.length) throw new Error("원본에 중복 행이 있습니다.");

  process.loadEnvFile(resolve(".env.local"));
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !secret) throw new Error("NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY 가 필요합니다.");
  const { createClient } = await import("@supabase/supabase-js");
  const db = createClient(url, secret, { auth: { persistSession: false } });

  const { data: existing, error } = await db.from("graduation_requirements")
    .select("major_id, admission_year, track_id, category").eq("major_id", "cse");
  if (error) throw new Error(`조회 실패: ${error.code} ${error.message}`);
  const have = new Set(existing.map(key));
  const toInsert = rows.filter((r) => !have.has(key(r)));

  console.log(`원본 ${source.length}행 / 전공선택 제외 ${skipped}행 / 대상 ${rows.length}행 / 이미 있음 ${rows.length - toInsert.length}행 / 추가 ${toInsert.length}행`);
  const summary = {};
  for (const r of toInsert) {
    const k = `${r.category}${r.track_id ? `·${r.track_id}` : ""}`;
    summary[k] ??= {};
    summary[k][r.admission_year] = r.required_credits;
  }
  for (const [k, years] of Object.entries(summary)) {
    const list = Object.entries(years);
    console.log(`  ${k.padEnd(22)} ${list[0][0]}~${list.at(-1)[0]}학번: ${[...new Set(list.map(([, v]) => v))].join("/")}학점`);
  }
  if (!apply) {
    console.log("미리보기만 했습니다. 실제로 넣으려면 --apply 를 붙이세요.");
    return;
  }
  if (!toInsert.length) return;
  const { error: insertError } = await db.from("graduation_requirements").insert(toInsert);
  if (insertError) throw new Error(`추가 실패: ${insertError.code} ${insertError.message}`);
  console.log(`${toInsert.length}행을 추가했습니다.`);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
