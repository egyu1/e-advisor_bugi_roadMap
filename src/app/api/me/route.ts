// GET  /api/me  로그인 사용자와 프로필. 프로필을 아직 입력하지 않았으면 profile=null.
// POST /api/me  프로필 저장(처음 입력 또는 수정). { name, majorId, admissionYear, trackIds?, currentGrade? }
//
// profiles 는 가입 시 자동 생성되지 않으므로, 가입 직후 앱이 이 API 로 입력받아야 한다.
// 사용자 세션 클라이언트를 써서 RLS(본인 행만)가 적용된다.
import { jsonError } from "@/lib/api/http";
import { requireUser } from "@/lib/auth";

type ProfileRow = {
  name: string;
  major_id: string;
  admission_year: number;
  track_ids: string[];
  current_grade: number | null;
};

const CODE_PATTERN = /^[A-Za-z0-9_-]{1,40}$/;

function toProfile(p: ProfileRow) {
  return {
    name: p.name,
    majorId: p.major_id,
    admissionYear: p.admission_year,
    trackIds: p.track_ids,
    currentGrade: p.current_grade,
  };
}

export async function GET() {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;

  const { data, error } = await auth.supabase
    .from("profiles")
    .select("name, major_id, admission_year, track_ids, current_grade")
    .eq("user_id", auth.userId)
    .maybeSingle();
  if (error) {
    console.error("[me] profile query failed:", error.code);
    return jsonError(500, "internal", "내 정보를 불러오지 못했습니다.");
  }

  return Response.json({
    id: auth.userId,
    email: auth.email,
    profile: data ? toProfile(data as ProfileRow) : null,
  });
}

export async function POST(request: Request) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonError(422, "invalid_input", "요청 본문이 올바른 JSON 이 아닙니다.");
  }
  if (typeof body !== "object" || body === null) {
    return jsonError(422, "invalid_input", "요청 본문이 올바르지 않습니다.");
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const majorId = typeof body.majorId === "string" ? body.majorId.trim() : "";
  const admissionYear = body.admissionYear;
  const trackIds = body.trackIds ?? [];
  const currentGrade = body.currentGrade ?? null;
  const thisYear = new Date().getFullYear();

  if (!name || name.length > 50) return jsonError(422, "invalid_input", "이름은 1~50자여야 합니다.");
  if (!CODE_PATTERN.test(majorId)) return jsonError(422, "invalid_input", "majorId 가 올바르지 않습니다.");
  if (!Number.isInteger(admissionYear) || (admissionYear as number) < 1990 || (admissionYear as number) > thisYear + 1) {
    return jsonError(422, "invalid_input", "입학년도가 올바르지 않습니다.");
  }
  if (
    !Array.isArray(trackIds) ||
    trackIds.length > 3 ||
    !trackIds.every((t) => typeof t === "string" && CODE_PATTERN.test(t)) ||
    new Set(trackIds).size !== trackIds.length
  ) {
    return jsonError(422, "invalid_input", "trackIds 는 중복 없는 트랙 코드 배열(최대 3개)이어야 합니다.");
  }
  if (currentGrade !== null && (!Number.isInteger(currentGrade) || (currentGrade as number) < 1 || (currentGrade as number) > 6)) {
    return jsonError(422, "invalid_input", "currentGrade 는 1~6 사이 정수여야 합니다.");
  }

  const { data, error } = await auth.supabase
    .from("profiles")
    .upsert(
      {
        user_id: auth.userId,
        name,
        major_id: majorId,
        admission_year: admissionYear,
        track_ids: trackIds,
        current_grade: currentGrade,
      },
      { onConflict: "user_id" },
    )
    .select("name, major_id, admission_year, track_ids, current_grade")
    .single();
  if (error) {
    console.error("[me] profile upsert failed:", error.code);
    return jsonError(500, "internal", "내 정보를 저장하지 못했습니다.");
  }

  return Response.json({ id: auth.userId, email: auth.email, profile: toProfile(data as ProfileRow) });
}
