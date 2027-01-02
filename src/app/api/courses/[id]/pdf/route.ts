// GET /api/courses/{id}/pdf
// 강의계획서 PDF로 바로 이동한다. 화면에서는 <a href="/api/courses/{id}/pdf" target="_blank"> 로 연다.
// - 로그인 안 됨: /login 으로 이동
// - 없는 과목이거나 PDF가 등록되지 않은 과목: 404
import { redirect } from "next/navigation";
import { COURSE_ID_PATTERN, jsonError } from "@/lib/api/http";
import { requireUser } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

const PDF_BUCKET = "course-pdfs";

export async function GET(_request: Request, ctx: RouteContext<"/api/courses/[id]/pdf">) {
  const auth = await requireUser();
  if (auth instanceof Response) redirect("/login");

  const { id } = await ctx.params;
  if (!COURSE_ID_PATTERN.test(id)) {
    return jsonError(404, "not_found", "강의계획서를 찾을 수 없습니다.");
  }

  const db = getSupabaseAdmin();
  const { data, error } = await db
    .from("course_pdf")
    .select("path, filename")
    .eq("course_id", id)
    .limit(1)
    .maybeSingle();
  if (error) {
    console.error("[courses/id/pdf] course_pdf query failed:", error.code);
    return jsonError(500, "internal", "강의계획서를 불러오지 못했습니다.");
  }
  if (!data) return jsonError(404, "not_found", "강의계획서를 찾을 수 없습니다.");

  redirect(db.storage.from(PDF_BUCKET).getPublicUrl(data.path + data.filename).data.publicUrl);
}
