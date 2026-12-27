// course_embeddings 중 embedding 이 비어 있는 청크를 Gemini 임베딩으로 채운다.
//
// 사용법 (프로젝트 루트에서):
//   node scripts/embed-courses.mjs            빈 청크 개수만 확인(쓰지 않음)
//   node scripts/embed-courses.mjs --apply    임베딩 생성 후 model, embedding 저장
//
// - 모델: gemini-embedding-001, 기본 3072차원, taskType=RETRIEVAL_DOCUMENT
//   (검색 질의 쪽은 같은 모델 + RETRIEVAL_QUERY 를 써야 match_courses 에서 비교된다)
// - 벡터는 L2 정규화해서 저장한다(코사인 거리 기준이라 결과는 같고, 차원 축소 시에도 안전).
// - embedding 이 NULL 인 행만 갱신하므로 중간에 실패해도 다시 실행하면 이어서 진행한다.
// - Gemini 로는 강의계획서 청크 텍스트만 보낸다(학생 정보 없음).

import { resolve } from "node:path";

export const EMBED_MODEL = "gemini-embedding-001";
const BATCH = 50;

function normalize(v) {
  const n = Math.hypot(...v);
  if (!n) throw new Error("영벡터가 반환되었습니다.");
  return v.map((x) => x / n);
}

async function embedBatch(texts, key) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${EMBED_MODEL}:batchEmbedContents`;
  const body = {
    requests: texts.map((text) => ({
      model: `models/${EMBED_MODEL}`,
      content: { parts: [{ text }] },
      taskType: "RETRIEVAL_DOCUMENT",
    })),
  };
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(60_000),
    });
    if (res.ok) {
      const data = await res.json();
      return data.embeddings.map((e) => normalize(e.values));
    }
    if ([429, 500, 503].includes(res.status) && attempt < 5) {
      const wait = 5_000 * 2 ** attempt;
      console.log(`Gemini ${res.status}, ${wait / 1000}초 후 재시도`);
      await new Promise((r) => setTimeout(r, wait));
      continue;
    }
    // 응답 본문에 키가 들어가지는 않지만 길이는 제한해서 출력
    throw new Error(`Gemini 오류 ${res.status}: ${(await res.text()).slice(0, 200)}`);
  }
}

async function main() {
  const applyMode = process.argv.includes("--apply");
  process.loadEnvFile(resolve(".env.local"));
  const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: sk, GEMINI_API_KEY: gk } = process.env;
  if (!url || !sk || !gk) throw new Error(".env.local 에 필요한 환경변수가 없습니다.");

  const { createClient } = await import("@supabase/supabase-js");
  const db = createClient(url, sk, { auth: { persistSession: false, autoRefreshToken: false } });

  const pending = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from("course_embeddings")
      .select("id, content")
      .is("embedding", null)
      .order("id")
      .range(from, from + 999);
    if (error) throw new Error(`조회 실패: ${error.code} ${error.message}`);
    pending.push(...data);
    if (data.length < 1000) break;
  }
  console.log(`임베딩이 비어 있는 청크: ${pending.length}개`);
  if (!applyMode || pending.length === 0) {
    if (!applyMode) console.log("확인만 했습니다. 생성하려면 --apply 를 붙이세요.");
    return;
  }

  let done = 0;
  let dims = null;
  for (let i = 0; i < pending.length; i += BATCH) {
    const rows = pending.slice(i, i + BATCH);
    const vecs = await embedBatch(rows.map((r) => r.content), gk);
    if (vecs.length !== rows.length) throw new Error("임베딩 개수가 요청과 다릅니다.");
    dims ??= vecs[0].length;

    // 행마다 갱신(동시 10개). 이미 채워진 행은 건드리지 않는다.
    for (let j = 0; j < rows.length; j += 10) {
      await Promise.all(
        rows.slice(j, j + 10).map(async (r, k) => {
          const { error } = await db
            .from("course_embeddings")
            .update({ model: EMBED_MODEL, embedding: JSON.stringify(vecs[j + k]) })
            .eq("id", r.id)
            .is("embedding", null);
          if (error) throw new Error(`저장 실패: ${error.code} ${error.message}`);
        }),
      );
    }
    done += rows.length;
    console.log(`${done}/${pending.length} 완료`);
  }

  const { count: left } = await db
    .from("course_embeddings")
    .select("*", { count: "exact", head: true })
    .is("embedding", null);
  console.log(`완료. 차원: ${dims}, 남은 빈 청크: ${left}개`);
}

main().catch((e) => {
  console.error(`오류: ${e.message}`);
  process.exit(1);
});
