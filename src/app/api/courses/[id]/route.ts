// GET /api/courses/{id}
// 과목 상세: 기본 정보, 개요, 주차별 계획(강의계획서 청크).
import type { NextRequest } from "next/server";
import { COURSE_ID_PATTERN, jsonError, stripChunkPrefix } from "@/lib/api/http";
import { requireUser } from "@/lib/auth";
import {
  getSupabaseAdmin,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";

type Offering = { term: string; confirmed: boolean };

export async function GET(
  _request: NextRequest,
  ctx: RouteContext<"/api/courses/[id]">,
) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;

  const { id } = await ctx.params;
  if (!COURSE_ID_PATTERN.test(id)) {
    return jsonError(404, "not_found", "과목을 찾을 수 없습니다.");
  }

  if (!isSupabaseAdminConfigured()) {
    return jsonError(
      503,
      "upstream_unavailable",
      "과목 정보 연결이 아직 준비되지 않았습니다.",
    );
  }
  const db = getSupabaseAdmin();
  const [courseRes, chunkRes] = await Promise.all([
    db
      .from("courses")
      .select("id, name, credits, offerings, overview, skills, keywords")
      .eq("id", id)
      .maybeSingle(),
    db
      .from("course_embeddings")
      .select("week, content, source_title")
      .eq("course_id", id)
      .not("week", "is", null)
      .order("week"),
  ]);

  if (courseRes.error || chunkRes.error) {
    console.error(
      "[courses/id] query failed:",
      courseRes.error?.code ?? chunkRes.error?.code,
    );
    return jsonError(500, "internal", "과목 정보를 불러오지 못했습니다.");
  }
  const c = courseRes.data;
  if (!c) return jsonError(404, "not_found", "과목을 찾을 수 없습니다.");

  return Response.json({
    id: c.id,
    name: c.name,
    credits: Number(c.credits),
    offerings: (c.offerings as Offering[]).map((o) => ({
      term: o.term,
      confirmed: o.confirmed,
    })),
    overview: c.overview,
    skills: c.skills,
    keywords: c.keywords,
    sourceTitle: chunkRes.data[0]?.source_title ?? null,
    weeklyPlan: chunkRes.data.map((w) => ({
      week: w.week as number,
      content: stripChunkPrefix(w.content, w.week as number),
    })),
  });
}
