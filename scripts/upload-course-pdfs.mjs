// 강의계획서 PDF를 Supabase Storage(course-pdfs 버킷)에 올리고 course_pdf 테이블에 등록한다.
//
// PDF는 학교 자료라 저장소에 넣지 않는다. 폴더 경로를 인자로 받는다.
//
// 사용법 (프로젝트 루트에서):
//   node scripts/upload-course-pdfs.mjs <PDF 폴더>            미리보기만(아무것도 올리지 않음)
//   node scripts/upload-course-pdfs.mjs <PDF 폴더> --apply    업로드 + course_pdf 등록
//
// 규칙
// - 파일명은 "{과목코드}_{과목명}.pdf". 과목코드로 courses 와 짝을 맞춘다(courses 에 없는 코드는 건너뜀).
// - Storage 경로는 한글을 쓸 수 없어(InvalidKey) "{YEAR}/{과목코드}.pdf" 로 올린다.
//   course_pdf.path = "{YEAR}/", filename = "{과목코드}.pdf" -> path + filename 이 Storage 경로.
// - source_title 은 course_embeddings 와 같은 형식: "{과목명} 강의계획서 ({YEAR}학년도)".
// - 이미 올라간 파일은 덮어쓰지 않는다(upsert: false, 409면 건너뜀).
// - course_pdf 는 course_id 기준으로 있으면 건너뛰고 없으면 넣는다. 삭제는 하지 않는다.

import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const BUCKET = "course-pdfs";
const YEAR = "2026";

function parseArgs(argv) {
  const args = { dir: null, apply: false };
  for (const a of argv) {
    if (a === "--apply") args.apply = true;
    else if (!a.startsWith("--") && !args.dir) args.dir = a;
    else throw new Error(`알 수 없는 인자: ${a}`);
  }
  if (!args.dir) throw new Error("PDF 폴더 경로를 인자로 주세요.");
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  process.loadEnvFile(resolve(".env.local"));
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY 가 필요합니다.");
  const { createClient } = await import("@supabase/supabase-js");
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  const { data: courses, error: cErr } = await db.from("courses").select("id, name");
  if (cErr) throw new Error(`courses 조회 실패: ${cErr.code}`);
  const nameById = new Map(courses.map((c) => [c.id, c.name]));

  const files = readdirSync(args.dir).filter((f) => f.toLowerCase().endsWith(".pdf")).sort();
  const items = [];
  const unknown = [];
  for (const f of files) {
    const id = f.split("_")[0];
    if (!nameById.has(id)) {
      unknown.push(f);
      continue;
    }
    items.push({
      file: join(args.dir, f),
      course_id: id,
      path: `${YEAR}/`,
      filename: `${id}.pdf`,
      source_title: `${nameById.get(id)} 강의계획서 (${YEAR}학년도)`,
    });
  }
  const dup = items.filter((it, i) => items.findIndex((x) => x.course_id === it.course_id) !== i);
  if (dup.length) throw new Error(`같은 과목 코드 파일이 여러 개: ${dup.map((d) => d.course_id).join(", ")}`);

  console.log(`PDF ${files.length}개 / 대상 ${items.length}개 / courses에 없는 파일 ${unknown.length}개`);
  unknown.forEach((f) => console.log(`  건너뜀(코드 없음): ${f}`));
  console.log("예시:", JSON.stringify({ ...items[0], file: undefined }));
  if (!args.apply) {
    console.log("미리보기만 했습니다. 올리려면 --apply 를 붙이세요.");
    return;
  }

  const { data: existingRows, error: eErr } = await db.from("course_pdf").select("course_id");
  if (eErr) throw new Error(`course_pdf 조회 실패: ${eErr.code} ${eErr.message}`);
  const registered = new Set(existingRows.map((r) => r.course_id));

  let uploaded = 0, skippedFile = 0, inserted = 0;
  const failed = [];
  for (const it of items) {
    const objectPath = it.path + it.filename;
    const { error: upErr } = await db.storage
      .from(BUCKET)
      .upload(objectPath, readFileSync(it.file), { contentType: "application/pdf", upsert: false });
    if (upErr) {
      const status = upErr.statusCode ?? upErr.status;
      if (String(status) === "409" || /exists/i.test(upErr.message)) skippedFile++;
      else {
        failed.push(`${it.course_id}: 업로드 ${upErr.message}`);
        continue;
      }
    } else uploaded++;

    if (registered.has(it.course_id)) continue;
    const row = { course_id: it.course_id, path: it.path, filename: it.filename, source_title: it.source_title };
    const { error: insErr } = await db.from("course_pdf").insert(row);
    if (insErr) failed.push(`${it.course_id}: 등록 ${insErr.code} ${insErr.message}`);
    else inserted++;
  }
  console.log(`업로드 ${uploaded} / 이미 있음 ${skippedFile} / course_pdf 등록 ${inserted} / 실패 ${failed.length}`);
  failed.forEach((f) => console.log(`  실패: ${f}`));
  if (failed.length) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
