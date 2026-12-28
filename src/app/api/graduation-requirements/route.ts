import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/api/http";
import { invalid } from "@/lib/api/roadmaps";

export async function GET(request: Request) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const params = new URL(request.url).searchParams;
  const major = params.get("major")?.trim();
  const year = params.get("admissionYear");
  if (!major || !year || !/^\d{4}$/.test(year)) {
    return invalid("전공 코드(major)와 4자리 입학년도(admissionYear)가 필요합니다.");
  }
  const { data, error } = await auth.supabase.from("graduation_requirements")
    .select("id, category, trackId:track_id, requiredCredits:required_credits, sourceUrl:source_url")
    .eq("major_id", major).eq("admission_year", Number(year))
    .order("category").order("track_id", { nullsFirst: true });
  if (error) return jsonError(500, "internal", "졸업요건을 조회하지 못했습니다.");
  return Response.json({ items: data, status: data.length ? "available" : "unknown" });
}
