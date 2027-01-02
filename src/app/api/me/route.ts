// GET   /api/me  로그인 사용자와 프로필. 프로필을 아직 입력하지 않았으면 profile=null.
// POST  /api/me  프로필 전체 저장(처음 입력 또는 전체 교체). { name, majorId, admissionYear, trackIds?, currentGrade? }
//                전체 교체라 trackIds 를 빼면 빈 배열, currentGrade 를 빼면 null 로 저장된다.
// PATCH /api/me  프로필 일부 수정. 보낸 항목만 바꾸고 뺀 항목은 그대로 둔다.
//                trackIds: [] 와 currentGrade: null 은 "비우기"로 처리한다. 프로필이 없으면 404(POST 로 먼저 등록).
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
const PROFILE_FIELDS = "name, major_id, admission_year, track_ids, current_grade";

function toProfile(p: ProfileRow) {
  return {
    name: p.name,
    majorId: p.major_id,
    admissionYear: p.admission_year,
    trackIds: p.track_ids,
    currentGrade: p.current_grade,
  };
}

// 항목별 검사. 올바르면 DB 값, 아니면 오류 응답.
const check = {
  name(v: unknown) {
    const name = typeof v === "string" ? v.trim() : "";
    return name && name.length <= 50 ? name : jsonError(422, "invalid_input", "이름은 1~50자여야 합니다.");
  },
  majorId(v: unknown) {
    const majorId = typeof v === "string" ? v.trim() : "";
    return CODE_PATTERN.test(majorId) ? majorId : jsonError(422, "invalid_input", "majorId 가 올바르지 않습니다.");
  },
  admissionYear(v: unknown) {
    const thisYear = new Date().getFullYear();
    return Number.isInteger(v) && (v as number) >= 1990 && (v as number) <= thisYear + 1
      ? (v as number)
      : jsonError(422, "invalid_input", "입학년도가 올바르지 않습니다.");
  },
  trackIds(v: unknown) {
    return Array.isArray(v) &&
      v.length <= 3 &&
      v.every((t) => typeof t === "string" && CODE_PATTERN.test(t)) &&
      new Set(v).size === v.length
      ? (v as string[])
      : jsonError(422, "invalid_input", "trackIds 는 중복 없는 트랙 코드 배열(최대 3개)이어야 합니다.");
  },
  currentGrade(v: unknown) {
    return v === null || (Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 6)
      ? (v as number | null)
      : jsonError(422, "invalid_input", "currentGrade 는 1~6 사이 정수여야 합니다.");
  },
};
const COLUMNS = {
  name: "name",
  majorId: "major_id",
  admissionYear: "admission_year",
  trackIds: "track_ids",
  currentGrade: "current_grade",
} as const;
type Field = keyof typeof COLUMNS;

async function readJson(request: Request): Promise<Record<string, unknown> | Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(422, "invalid_input", "요청 본문이 올바른 JSON 이 아닙니다.");
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return jsonError(422, "invalid_input", "요청 본문이 올바르지 않습니다.");
  }
  return body as Record<string, unknown>;
}

// fields 에 있는 항목을 검사해 DB 컬럼 값으로 바꾼다.
function toColumns(body: Record<string, unknown>, fields: Field[]): Record<string, unknown> | Response {
  const values: Record<string, unknown> = {};
  for (const field of fields) {
    const result = check[field](body[field]);
    if (result instanceof Response) return result;
    values[COLUMNS[field]] = result;
  }
  return values;
}

export async function GET() {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;

  const { data, error } = await auth.supabase
    .from("profiles")
    .select(PROFILE_FIELDS)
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
  const body = await readJson(request);
  if (body instanceof Response) return body;

  // 전체 교체: 빠진 선택 항목은 기본값
  const values = toColumns(
    { ...body, trackIds: body.trackIds ?? [], currentGrade: body.currentGrade ?? null },
    ["name", "majorId", "admissionYear", "trackIds", "currentGrade"],
  );
  if (values instanceof Response) return values;

  const { data, error } = await auth.supabase
    .from("profiles")
    .upsert({ user_id: auth.userId, ...values }, { onConflict: "user_id" })
    .select(PROFILE_FIELDS)
    .single();
  if (error) {
    console.error("[me] profile upsert failed:", error.code);
    return jsonError(500, "internal", "내 정보를 저장하지 못했습니다.");
  }

  return Response.json({ id: auth.userId, email: auth.email, profile: toProfile(data as ProfileRow) });
}

export async function PATCH(request: Request) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const body = await readJson(request);
  if (body instanceof Response) return body;

  const fields = (Object.keys(COLUMNS) as Field[]).filter((f) => body[f] !== undefined);
  if (!fields.length) {
    return jsonError(422, "invalid_input", "바꿀 항목(name, majorId, admissionYear, trackIds, currentGrade)을 보내 주세요.");
  }
  const values = toColumns(body, fields);
  if (values instanceof Response) return values;

  const { data, error } = await auth.supabase
    .from("profiles")
    .update(values)
    .eq("user_id", auth.userId)
    .select(PROFILE_FIELDS)
    .maybeSingle();
  if (error) {
    console.error("[me] profile update failed:", error.code);
    return jsonError(500, "internal", "내 정보를 저장하지 못했습니다.");
  }
  if (!data) return jsonError(404, "not_found", "프로필이 아직 없습니다. POST /api/me 로 먼저 등록해 주세요.");

  return Response.json({ id: auth.userId, email: auth.email, profile: toProfile(data as ProfileRow) });
}
