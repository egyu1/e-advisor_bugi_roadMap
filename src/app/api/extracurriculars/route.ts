// GET /api/extracurriculars?jobId=&kind=
// 비교과 목록. status: open(신청 마감일이 오늘 이후) · always(마감 없는 자격증, 상시 준비)
//   · unknown(신청 기간 미확인) · closed(지난 모집, 다음 회차 참고)
// 정렬: 모집 중(마감 빠른 순) → 상시 → 미확인 → 지난 모집(최근 순)
// 항목: { id, title, kind, period, link, source, sourceType, suggestedMemo, applyEnd, pointsNote, description, target, status }
//   sourceType: school(학교 안 기관이 운영) / external(Q-Net 등 외부). kind(활동 유형)와 별개인 출처 분류.
//   suggestedMemo: 기본 계획 문구. 지금 자료에는 없어 null.
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/api/http";
import { invalid } from "@/lib/api/roadmaps";

type Row = { id: string; title: string; applyEnd: string | null; [key: string]: unknown };
const RANK = { open: 0, always: 1, unknown: 2, closed: 3 } as const;

/** 한국 시간 기준 오늘(YYYY-MM-DD) */
function todayInSeoul() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
}

export async function GET(request: Request) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const params = new URL(request.url).searchParams;
  const job = params.get("jobId")?.trim();
  const kind = params.get("kind");
  if (kind && !["training", "certificate", "campus"].includes(kind)) {
    return invalid("비교과 유형은 training, certificate, campus 중 하나여야 합니다.");
  }
  let query = auth.supabase.from("extracurriculars")
    .select("id, title, kind, period, link, source, applyEnd:apply_end, pointsNote:points_note, description, target")
    .order("title").order("id");
  if (kind) query = query.eq("kind", kind);
  if (job) query = query.contains("job_ids", [job]);
  const { data, error } = await query;
  if (error) return jsonError(500, "internal", "비교과 목록을 불러오지 못했습니다.");
  const today = todayInSeoul();
  const items = (data as Row[])
    .map((row) => ({
      ...row,
      sourceType: String(row.source ?? "").startsWith("한성대학교") ? ("school" as const) : ("external" as const),
      suggestedMemo: null,
      status: row.applyEnd
        ? row.applyEnd >= today
          ? ("open" as const)
          : ("closed" as const)
        : row.kind === "certificate"
          ? ("always" as const)
          : ("unknown" as const),
    }))
    .sort((a, b) => {
      if (a.status !== b.status) return RANK[a.status] - RANK[b.status];
      if (a.status === "open") return String(a.applyEnd).localeCompare(String(b.applyEnd));
      if (a.status === "closed") return String(b.applyEnd).localeCompare(String(a.applyEnd));
      return 0;
    });
  return Response.json({ items });
}
