// GET  /api/activities?type=PROJECT|AWARD|CERTIFICATE  내 포트폴리오 활동 목록(학기순)
// POST /api/activities                                 활동 등록(요청서 6.2 형식, 유형별 필수 필드 검사)
//   공통 필수: type, term, title
//   PROJECT     필수 startDate, endDate, role, teamSize, description / 선택 link, images[{fileId,caption,sortOrder}], attachmentId, awardIds[]
//   AWARD       필수 awardName, awardDate, organizer, awardType(INDIVIDUAL|TEAM), description / 선택 projectId 또는 entryName
//   CERTIFICATE 필수 issuer, acquiredDate / 선택 expirationDate, certificateNumber, link
//   파일은 POST /api/files 로 먼저 올리고 받은 fileId 를 넣는다. 사진·첨부의 url 은 본인 열람용 1시간 주소다.
import { requireUser } from "@/lib/auth";
import { readBody, invalid } from "@/lib/api/roadmaps";
import {
  activityColumns, activityError, checkProject, kindOf, linkAwards, parseActivity, resolveFiles, toActivities, TYPES,
  type ActivityRow, type ActivityType,
} from "@/lib/api/activities";

export async function GET(request: Request) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const type = new URL(request.url).searchParams.get("type");
  if (type && !TYPES.includes(type as ActivityType)) return invalid("type 은 PROJECT, AWARD, CERTIFICATE 중 하나여야 합니다.");
  let query = auth.supabase.from("activities").select(activityColumns).eq("user_id", auth.userId);
  if (type) query = query.eq("kind", kindOf(type as ActivityType));
  const { data, error } = await query.order("term", { ascending: true, nullsFirst: false }).order("created_at");
  if (error) return activityError(error);
  return Response.json({ items: await toActivities(auth.supabase, auth.userId, data as ActivityRow[]) });
}

export async function POST(request: Request) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const body = await readBody(request);
  if (!body) return invalid("JSON 객체를 보내 주세요.");
  const parsed = parseActivity(body);
  if (parsed instanceof Response) return parsed;
  const projectCheck = await checkProject(auth.supabase, auth.userId, parsed.columns.related_project_id);
  if (projectCheck) return projectCheck;
  const files = await resolveFiles(auth.supabase, auth.userId, parsed);
  if (files instanceof Response) return files;

  const { data, error } = await auth.supabase.from("activities")
    .insert({ ...parsed.columns, ...files, user_id: auth.userId }).select(activityColumns).single();
  if (error) return activityError(error);
  const row = data as ActivityRow;
  if (parsed.awardIds?.length) {
    const linked = await linkAwards(auth.supabase, auth.userId, row.id, parsed.awardIds);
    if (linked) {
      await auth.supabase.from("activities").delete().eq("id", row.id).eq("user_id", auth.userId);
      return linked;
    }
  }
  const [item] = await toActivities(auth.supabase, auth.userId, [row]);
  return Response.json(item, { status: 201 });
}
