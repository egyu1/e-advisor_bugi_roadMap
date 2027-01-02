// 팀원이 Q-Net 에서 고른 컴공 관련 국가자격(qnet.json)을 extracurriculars 테이블에 자격증으로 넣는다.
// 원본 파일은 팀 Drive 에만 두고 레포에는 올리지 않는다(경로를 인자로 받음).
//
// 사용법 (프로젝트 루트에서):
//   node scripts/seed-qnet-certificates.mjs <qnet.json 경로>           미리보기만
//   node scripts/seed-qnet-certificates.mjs <qnet.json 경로> --apply   없는 항목만 추가
//
// 규칙
// - 분야 태그(skills)를 팀 jobs.id 로 바꾼다. 모르는 태그가 있으면 멈춘다.
// - 마감일은 비워 둔다(상시 준비 항목). 시험 일정·응시 자격·포인트는 Q-Net 과 학교 공지에서 확인한다.
// - 이미 있는 id 는 건너뛴다(덮어쓰기·삭제 없음).

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const SKILL_MAP = {
  "SW개발": ["backend-developer", "frontend-developer", "fullstack-developer", "android-developer", "ios-developer",
    "game-client-developer", "game-server-developer", "embedded-developer", "system-software-developer", "qa-engineer"],
  "웹": ["backend-developer", "frontend-developer", "fullstack-developer"],
  "데이터": ["data-analyst", "data-engineer", "data-scientist", "ml-engineer", "database-administrator"],
  "모바일": ["android-developer", "ios-developer"],
  "인프라": ["cloud-engineer", "devops-engineer", "network-engineer", "database-administrator"],
  "정보보안": ["security-engineer"],
  "콘텐츠": ["technical-artist", "game-planner", "graphics-engineer"],
  "게임·XR": ["game-client-developer", "xr-developer", "graphics-engineer", "technical-artist"],
  "기획": ["service-planner", "game-planner"],
};

async function main() {
  const argv = process.argv.slice(2);
  const apply = argv.includes("--apply");
  const files = argv.filter((a) => a !== "--apply");
  if (files.length !== 1) throw new Error("qnet.json 경로를 하나 넣어 주세요.");
  const source = JSON.parse(readFileSync(resolve(files[0]), "utf8"));

  process.loadEnvFile(resolve(".env.local"));
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !secret) throw new Error("NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY 가 필요합니다.");
  const { createClient } = await import("@supabase/supabase-js");
  const db = createClient(url, secret, { auth: { persistSession: false } });

  const { data: jobs, error: jobError } = await db.from("jobs").select("id");
  if (jobError) throw new Error(`jobs 조회 실패: ${jobError.code}`);
  const jobIds = new Set(jobs.map((j) => j.id));

  const rows = source.map((c) => {
    if (!/^\d{3,5}$/.test(c.id) || !c.title?.trim()) throw new Error(`항목 확인: ${JSON.stringify(c)}`);
    if (!c.url?.startsWith("https://www.q-net.or.kr/")) throw new Error(`링크 확인: ${c.title}`);
    const ids = new Set();
    for (const skill of c.skills ?? []) {
      const mapped = SKILL_MAP[skill];
      if (!mapped) throw new Error(`모르는 분야 태그: "${skill}" (${c.title})`);
      for (const id of mapped) {
        if (!jobIds.has(id)) throw new Error(`jobs 에 없는 id: ${id}`);
        ids.add(id);
      }
    }
    return {
      id: `qnet-${c.id}`,
      title: c.title.trim(),
      kind: "certificate",
      job_ids: [...ids],
      period: "국가기술자격 정기시험 · 회차별 일정은 Q-Net에서 확인",
      link: c.url,
      source: "Q-Net",
      external_id: c.id,
      apply_end: null,
      points_note: null,
      description: `관련 분야: ${(c.skills ?? []).join(" · ")}`,
      target: "응시 자격(학년·이수학점 등)은 종목별로 다르니 Q-Net에서 확인해 주세요.",
    };
  });

  const { data: existing, error } = await db.from("extracurriculars").select("id").in("id", rows.map((r) => r.id));
  if (error) throw new Error(`extracurriculars 조회 실패: ${error.code} ${error.message}`);
  const have = new Set(existing.map((r) => r.id));
  const toInsert = rows.filter((r) => !have.has(r.id));
  console.log(`목록 ${rows.length}건 / 이미 있음 ${have.size}건 / 추가 대상 ${toInsert.length}건`);
  for (const r of toInsert) console.log(`  + ${r.id}  ${r.title}  | ${r.description} | 직무 ${r.job_ids.length}개`);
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
