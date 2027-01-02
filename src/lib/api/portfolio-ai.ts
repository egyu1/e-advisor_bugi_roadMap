// 포트폴리오 추천·초안(POST /api/portfolios/recommend, /api/portfolios/draft) 공통 로직.
// Gemini 에는 목표(직무 설명·공고 본문)와 활동의 유형·학기·이름·역할·팀 규모·기관·등급·설명만 보낸다.
// 이름, 이메일, 학번, 링크, 사진·첨부 파일은 보내지 않는다.
import type { SupabaseClient } from "@supabase/supabase-js";
import { jsonError } from "@/lib/api/http";
import { activityColumns, typeOf, type ActivityRow } from "@/lib/api/activities";

export const MAX_DESCRIPTION = 1500;
const TYPE_LABEL = { project: "프로젝트", award: "수상", certificate: "자격증" } as const;

export type PostingAnalysis = {
  companyName: string | null;
  jobTitle: string | null;
  responsibilities: string[];
  qualifications: string[];
  preferredQualifications: string[];
  sourceUrl: string | null;
};

export const clip = (v: unknown, max = 300) => (typeof v === "string" ? v.trim().slice(0, max) : "");
export const lines = (v: unknown) => (Array.isArray(v) ? v.map((x) => clip(x, 150)).filter(Boolean).slice(0, 10) : []);

/** 요청으로 받은 분석 결과(초안 요청에 다시 보낸 것)를 검사해 정리한다. */
export function parseAnalysis(v: unknown): PostingAnalysis | null {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  return {
    companyName: clip(o.companyName, 100) || null,
    jobTitle: clip(o.jobTitle, 100) || null,
    responsibilities: lines(o.responsibilities),
    qualifications: lines(o.qualifications),
    preferredQualifications: lines(o.preferredQualifications),
    sourceUrl: typeof o.sourceUrl === "string" ? o.sourceUrl.slice(0, 2048) : null,
  };
}

export function analysisText(a: PostingAnalysis) {
  return [
    a.companyName ? `회사: ${a.companyName}` : null,
    a.jobTitle ? `직무: ${a.jobTitle}` : null,
    a.responsibilities.length ? `주요 업무: ${a.responsibilities.join(" / ")}` : null,
    a.qualifications.length ? `자격 요건: ${a.qualifications.join(" / ")}` : null,
    a.preferredQualifications.length ? `우대 사항: ${a.preferredQualifications.join(" / ")}` : null,
  ].filter(Boolean).join("\n");
}

export async function loadJob(db: SupabaseClient, jobId: string) {
  const { data, error } = await db.from("jobs").select("id, name, description").eq("id", jobId).maybeSingle();
  if (error) {
    console.error("[portfolios] job lookup failed:", error.code);
    return jsonError(500, "internal", "직무 정보를 불러오지 못했습니다.");
  }
  if (!data) return jsonError(422, "invalid_input", "존재하지 않는 targetJobId 입니다.", { field: "targetJobId" });
  return data as { id: string; name: string; description: string | null };
}

export async function loadActivities(db: SupabaseClient, userId: string, ids?: string[]) {
  let query = db.from("activities").select(activityColumns).eq("user_id", userId);
  if (ids) query = query.in("id", ids);
  const { data, error } = await query.order("term", { ascending: false, nullsFirst: false }).limit(60);
  if (error) {
    console.error("[portfolios] activities query failed:", error.code);
    return jsonError(500, "internal", "활동 기록을 불러오지 못했습니다.");
  }
  return data as ActivityRow[];
}

/** 모델에 보내는 활동 한 줄(개인정보·링크·파일 제외). */
export function activityLine(a: ActivityRow) {
  const meta = [
    TYPE_LABEL[a.kind],
    a.term ? `${a.term.replace("-", "년 ")}학기` : null,
    a.role ? `역할 ${a.role}` : null,
    a.team_size ? `팀 ${a.team_size}` : null,
    a.organization ? `기관 ${a.organization}` : null,
    a.award_rank ? `상명·등급 ${a.award_rank}` : null,
  ].filter(Boolean).join(", ");
  const description = a.description ? `\n  설명: ${a.description.slice(0, MAX_DESCRIPTION)}` : "";
  return `- ${a.id}: ${a.title} [${meta}]${description}`;
}

export { typeOf };
