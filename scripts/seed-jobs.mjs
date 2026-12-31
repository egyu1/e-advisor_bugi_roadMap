// supabase/seed/jobs.json 의 직무 목록을 jobs 테이블에 넣는다.
//
// 사용법 (프로젝트 루트에서):
//   node scripts/seed-jobs.mjs           미리보기만(아무것도 쓰지 않음)
//   node scripts/seed-jobs.mjs --apply   없는 직무만 추가
//
// 규칙
// - 이미 있는 id 는 건너뛴다(덮어쓰지 않음). 내용을 고치려면 Supabase 에서 직접 수정한다.
// - 삭제는 하지 않는다.
// - source = "manual" (팀이 직접 작성한 목록).

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ID_PATTERN = /^[a-z0-9-]{1,50}$/;

async function main() {
  const argv = process.argv.slice(2);
  const unknown = argv.filter((a) => a !== "--apply");
  if (unknown.length) throw new Error(`알 수 없는 인자: ${unknown.join(" ")}`);
  const apply = argv.includes("--apply");

  const jobs = JSON.parse(readFileSync(resolve("supabase/seed/jobs.json"), "utf8"));
  const seen = new Set();
  for (const job of jobs) {
    if (!ID_PATTERN.test(job.id)) throw new Error(`id 형식 오류: ${job.id}`);
    if (seen.has(job.id)) throw new Error(`id 중복: ${job.id}`);
    seen.add(job.id);
    if (!job.name?.trim() || !job.description?.trim()) throw new Error(`이름/설명 누락: ${job.id}`);
    if (!Array.isArray(job.skills) || job.skills.length === 0) throw new Error(`skills 누락: ${job.id}`);
  }

  process.loadEnvFile(resolve(".env.local"));
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY 가 필요합니다.");
  const { createClient } = await import("@supabase/supabase-js");
  const db = createClient(url, key, { auth: { persistSession: false } });

  const { data: existing, error } = await db.from("jobs").select("id").in("id", [...seen]);
  if (error) throw new Error(`jobs 조회 실패: ${error.code}`);
  const existingIds = new Set(existing.map((r) => r.id));
  const toInsert = jobs.filter((j) => !existingIds.has(j.id));

  console.log(`목록 ${jobs.length}개 / 이미 있음 ${existingIds.size}개 / 추가 대상 ${toInsert.length}개`);
  for (const j of toInsert) console.log(`  + ${j.id}  ${j.name}`);
  if (!apply) {
    console.log("미리보기만 했습니다. 실제로 넣으려면 --apply 를 붙이세요.");
    return;
  }
  if (toInsert.length === 0) return;

  const rows = toInsert.map((j) => ({
    id: j.id,
    name: j.name.trim(),
    description: j.description.trim(),
    skills: j.skills,
    source: "manual",
  }));
  const { error: insertError } = await db.from("jobs").insert(rows);
  if (insertError) throw new Error(`jobs 추가 실패: ${insertError.code} ${insertError.message}`);
  console.log(`${rows.length}개 추가했습니다.`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
