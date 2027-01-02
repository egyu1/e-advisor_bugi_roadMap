// GET  /api/activities          내 포트폴리오 활동 목록(사진·첨부에 1시간 서명 주소 포함)
//                               프로젝트에는 awardIds(연결된 수상 ID 목록)가 붙는다.
// POST /api/activities          활동 추가 { kind, title, term?, startedOn?, endedOn?, role?, teamSize?,
//                               achievedOn?, organization?, awardRank?, awardType?, relatedProjectId?, description?, link?,
//                               entryTitle?, certNumber?, expiresOn?, awardIds?(프로젝트만) }
import { requireUser } from "@/lib/auth";
import { readBody, invalid } from "@/lib/api/roadmaps";
import {
  activityError, activityFields, linkAwards, parseAwardIds, toColumns, withAwardIds, withSignedUrls,
} from "@/lib/api/activities";

export async function GET() {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const { data, error } = await auth.supabase.from("activities").select(activityFields)
    .eq("user_id", auth.userId)
    .order("term", { ascending: true, nullsFirst: false })
    .order("created_at");
  if (error) return activityError(error);
  const items = await withSignedUrls(auth.supabase, data as never);
  return Response.json({ items: await withAwardIds(auth.supabase, auth.userId, items as never, true) });
}

export async function POST(request: Request) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const body = await readBody(request);
  if (!body) return invalid("JSON 객체를 보내 주세요.");
  const columns = toColumns(body, true);
  if (columns instanceof Response) return columns;
  const awardIds = parseAwardIds(body);
  if (awardIds instanceof Response) return awardIds;
  if (awardIds !== undefined && columns.kind !== "project") return invalid("awardIds 는 프로젝트에만 쓸 수 있습니다.");
  const { data, error } = await auth.supabase.from("activities")
    .insert({ ...columns, user_id: auth.userId }).select(activityFields).single();
  if (error) return activityError(error);
  if (awardIds?.length) {
    const linked = await linkAwards(auth.supabase, auth.userId, (data as { id: string }).id, awardIds);
    if (linked) return linked;
  }
  const items = await withSignedUrls(auth.supabase, [data as never]);
  const [item] = await withAwardIds(auth.supabase, auth.userId, items as never);
  return Response.json(item, { status: 201 });
}
