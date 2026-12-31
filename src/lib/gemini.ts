// 서버 전용: GEMINI_API_KEY 를 사용하므로 클라이언트 컴포넌트에서 import 금지.
// Gemini 로는 직무·목표 문장만 보낸다. 학생 개인정보(이름, 학번, 이수 내역 등)는 넣지 않는다.

// 적재 스크립트(scripts/embed-courses.mjs)와 같은 모델이어야 match_courses 에서 비교된다.
export const EMBED_MODEL = "gemini-embedding-001";

export class GeminiError extends Error {}

export async function embedQuery(text: string): Promise<number[]> {
  if (typeof window !== "undefined") {
    throw new Error("embedQuery must not be called in the browser");
  }
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new GeminiError("GEMINI_API_KEY is not set");

  let res: Response;
  try {
    res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${EMBED_MODEL}:embedContent`,
      {
        method: "POST",
        headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
        body: JSON.stringify({ content: { parts: [{ text }] }, taskType: "RETRIEVAL_QUERY" }),
        signal: AbortSignal.timeout(10_000),
      },
    );
  } catch {
    throw new GeminiError("Gemini request failed");
  }
  if (!res.ok) throw new GeminiError(`Gemini responded ${res.status}`);

  const data = (await res.json()) as { embedding?: { values?: number[] } };
  const values = data.embedding?.values;
  if (!values?.length) throw new GeminiError("Gemini returned no embedding");

  const norm = Math.hypot(...values);
  if (!norm) throw new GeminiError("Gemini returned a zero vector");
  return values.map((x) => x / norm);
}

// 문장 생성 모델. 코드에서 고정하고, 바꿀 때는 GEMINI_TEXT_MODEL 환경 변수로 덮어쓴다.
export const TEXT_MODEL = process.env.GEMINI_TEXT_MODEL || "gemini-3.5-flash";

// responseSchema 는 Gemini 가 지원하는 OpenAPI 부분집합(type, properties, items, enum, required 등).
export type GeminiSchema = Record<string, unknown>;

// JSON 응답을 강제해서 받는다. 반환값은 검증 전이므로 호출한 쪽에서 꼭 다시 확인한다.
export async function generateJson(
  prompt: string,
  schema: GeminiSchema,
  options: { system?: string; temperature?: number } = {},
): Promise<unknown> {
  if (typeof window !== "undefined") {
    throw new Error("generateJson must not be called in the browser");
  }
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new GeminiError("GEMINI_API_KEY is not set");

  let res: Response;
  try {
    res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${TEXT_MODEL}:generateContent`,
      {
        method: "POST",
        headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(options.system ? { systemInstruction: { parts: [{ text: options.system }] } } : {}),
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: options.temperature ?? 0.4,
            responseMimeType: "application/json",
            responseSchema: schema,
          },
        }),
        signal: AbortSignal.timeout(30_000),
      },
    );
  } catch {
    throw new GeminiError("Gemini request failed");
  }
  if (!res.ok) throw new GeminiError(`Gemini responded ${res.status}`);

  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("");
  if (!text) throw new GeminiError("Gemini returned no text");
  try {
    return JSON.parse(text);
  } catch {
    throw new GeminiError("Gemini returned invalid JSON");
  }
}
