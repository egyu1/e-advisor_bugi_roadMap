// 팀원이 학교 공지에서 선별한 비교과 목록(details.json)을 extracurriculars 테이블에 넣는다.
// 원본 파일은 팀 Drive 에만 두고 레포에는 올리지 않는다(경로를 인자로 받음).
//
// 사용법 (프로젝트 루트에서):
//   node scripts/seed-extracurriculars.mjs <details.json 경로>           미리보기만
//   node scripts/seed-extracurriculars.mjs <details.json 경로> --apply   없는 항목만 추가
//
// 규칙
// - 이미 있는 id 는 건너뛴다(덮어쓰기·삭제 없음).
// - job_ids 는 원본의 추천 직무 문구를 팀 jobs.id 로 바꾼다. 모르는 문구가 있으면 멈춘다.
// - 신청 마감일은 period 의 "모집 YYYY년 …~MM.DD" 에서만 읽는다. 연도가 없으면 비워 둔다(미확인).
// - 포인트는 공지 문구 그대로 둔다. 비어 있으면 미확인(0점 아님).

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ALL = "*";
// 원본 추천 직무 문구 → jobs.id. ALL 은 컴퓨터공학부 전체 직무에 해당하는 활동.
const JOB_MAP = {
  "로봇·AI 개발": ["ml-engineer", "ai-service-developer", "computer-vision-engineer", "embedded-developer"],
  "백엔드 개발": ["backend-developer", "fullstack-developer"],
  "컴퓨터 비전·데이터 엔지니어링": ["computer-vision-engineer", "data-engineer", "ml-engineer"],
  "SW 역량검정": [ALL],
  "기술 탐색": [ALL],
  "프로그래밍 멘토링": [ALL],
  "프로그래밍 기초": [ALL],
  "기술 창업": [ALL],
  "공학 프로젝트": [ALL],
  "앱·SW 개발·네트워크 보안": ["android-developer", "ios-developer", "backend-developer", "fullstack-developer", "network-engineer", "security-engineer"],
  "애플리케이션 개발": ["backend-developer", "frontend-developer", "fullstack-developer"],
  "클라우드 보안": ["cloud-engineer", "security-engineer", "devops-engineer"],
  "보안 관제": ["security-engineer", "network-engineer"],
  "데이터 분석": ["data-analyst", "data-scientist"],
  "서비스 기획": ["service-planner", "data-analyst"],
  "제조 데이터 분석": ["data-analyst", "data-scientist", "ml-engineer"],
  "AI 개발": ["ml-engineer", "ai-service-developer", "data-scientist"],
  "모바일 앱 개발": ["android-developer", "ios-developer"],
  "오픈소스 개발": ["backend-developer", "fullstack-developer", "system-software-developer", "devops-engineer"],
  "AI·디지털 전환": ["ai-service-developer", "data-analyst", "cloud-engineer"],
  "AI 서비스 기획": ["service-planner", "ai-service-developer"],
};
const KINDS = new Set(["training", "certificate", "campus"]);

/** "모집 2026년 11.30~12.13 / 운영 …" → "2026-12-13". 해를 넘기면(12월 시작 → 1월 마감) 다음 해로 본다. */
export function applyEnd(period) {
  const m = /모집\s*(\d{4})년\s*([^/]*)/.exec(period ?? "");
  if (!m) return null;
  const dates = [...m[2].matchAll(/(\d{1,2})\.(\d{1,2})/g)].map((d) => [Number(d[1]), Number(d[2])]);
  if (!dates.length) return null;
  const [month, day] = dates.at(-1);
  let year = Number(m[1]);
  if (dates.length > 1 && month < dates[0][0]) year += 1;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

async function main() {
  const argv = process.argv.slice(2);
  const apply = argv.includes("--apply");
  const files = argv.filter((a) => a !== "--apply");
  if (files.length !== 1) throw new Error("details.json 경로를 하나 넣어 주세요.");
  const details = JSON.parse(readFileSync(resolve(files[0]), "utf8"));

  process.loadEnvFile(resolve(".env.local"));
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY 가 필요합니다.");
  const { createClient } = await import("@supabase/supabase-js");
  const db = createClient(url, key, { auth: { persistSession: false } });

  const { data: jobs, error: jobError } = await db.from("jobs").select("id");
  if (jobError) throw new Error(`jobs 조회 실패: ${jobError.code}`);
  const jobIds = jobs.map((j) => j.id).filter((id) => id !== "test-job");

  const used = new Map();
  const rows = details.map((d) => {
    if (!KINDS.has(d.kind)) throw new Error(`유형 오류: ${d.title}`);
    const mapped = JOB_MAP[d.job];
    if (!mapped) throw new Error(`모르는 직무 문구: "${d.job}" (${d.title})`);
    const ids = mapped.includes(ALL) ? jobIds : mapped;
    for (const id of ids) if (!jobIds.includes(id)) throw new Error(`jobs 에 없는 id: ${id}`);
    // 한 공지에 과정이 여러 개면 같은 공지 번호를 쓰므로 순번을 붙인다.
    const n = (used.get(d.id) ?? 0) + 1;
    used.set(d.id, n);
    const suffix = n > 1 ? `-${n}` : "";
    return {
      id: `hsu-${d.id}${suffix}`,
      title: d.title,
      kind: d.kind,
      job_ids: ids,
      period: d.period || null,
      link: d.link,
      source: d.source,
      external_id: `${d.id}${suffix}`,
      apply_end: applyEnd(d.period),
      points_note: d.points?.trim() || null,
      description: d.desc?.trim() || null,
      target: d.target?.trim() || null,
    };
  });

  const { data: existing, error } = await db.from("extracurriculars").select("id").in("id", rows.map((r) => r.id));
  if (error) throw new Error(`extracurriculars 조회 실패: ${error.code} ${error.message}`);
  const have = new Set(existing.map((r) => r.id));
  const toInsert = rows.filter((r) => !have.has(r.id));
  console.log(`목록 ${rows.length}건 / 이미 있음 ${have.size}건 / 추가 대상 ${toInsert.length}건`);
  for (const r of toInsert) {
    console.log(`  + ${r.id}  ${r.title}  | 마감 ${r.apply_end ?? "미확인"} | 포인트 ${r.points_note ?? "미확인"} | 직무 ${r.job_ids.length}개`);
  }
  if (!apply) {
    console.log("미리보기만 했습니다. 실제로 넣으려면 --apply 를 붙이세요.");
    return;
  }
  if (!toInsert.length) return;
  const { error: insertError } = await db.from("extracurriculars").insert(toInsert);
  if (insertError) throw new Error(`추가 실패: ${insertError.code} ${insertError.message}`);
  console.log(`${toInsert.length}건을 추가했습니다.`);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
