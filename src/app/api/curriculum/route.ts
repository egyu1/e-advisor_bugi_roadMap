// GET /api/curriculum?roadmapId=  메인 홈 "커리큘럼 노선도"
//   내 트랙(내 정보)의 과목과 공통 과목을 노선(lane)별 역(node)으로, 선수 관계를 선(edge)으로 돌려준다.
//   과목 상태는 이수 기록(course_history) → done, 로드맵 할 일(roadmapId, 없으면 최근 수정한 로드맵)의 상태 순으로 정한다.
//   next: 아직 이수·계획하지 않은 과목 중 필수 선수과목을 모두 이수했고 대상 학년이 내 학년 이하인 과목(최대 3개).
//     선수과목을 모두 마친 과목 → 마친 선수과목이 많은 과목 → 대상 학년이 내 학년에 가까운 과목 순.
// 응답: { grade, roadmapId, lanes, nodes, edges, next, summary }
//   node: { id, name, credits, lane, targetGrade, status: done|in_progress|planned|none, term }
//   edge: { from: 선수 과목, to: 과목, kind: required|recommended }
import type { NextRequest } from "next/server";
import { jsonError, UUID_PATTERN } from "@/lib/api/http";
import { requireUser } from "@/lib/auth";
import { currentAcademicYear, gradeAtTerm } from "@/lib/terms";
import { courseTrackId, findTrack, TRACKS } from "@/lib/tracks";

type Status = "done" | "in_progress" | "planned" | "none";
const STATUS_RANK: Record<Status, number> = { none: 0, planned: 1, in_progress: 2, done: 3 };
const NEXT_COUNT = 3;

// 대상 학년과 내 학년의 차이(전학년 과목은 1로 본다)
function gradeDistance(target: number | null, grade: number | null) {
  if (!grade) return target ?? 1;
  return target === null ? 1 : Math.abs(grade - target);
}

function nextReason(done: string[], missing: string[]) {
  const list = (names: string[]) => names.join(", ");
  if (done.length && !missing.length) return `선수 과목 ${list(done)}을(를) 이수해서 바로 들을 수 있어요.`;
  if (done.length) return `${list(done)}을(를) 이수했어요. ${list(missing)}도 들으면 더 도움이 돼요.`;
  if (missing.length) return `필수 선수 과목은 없어요. ${list(missing)}을(를) 먼저 들으면 더 도움이 돼요.`;
  return "먼저 들어야 하는 과목이 없어 바로 들을 수 있어요.";
}

export async function GET(request: NextRequest) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const db = auth.supabase;

  const roadmapParam = request.nextUrl.searchParams.get("roadmapId");
  if (roadmapParam && !UUID_PATTERN.test(roadmapParam)) {
    return jsonError(422, "invalid_input", "roadmapId 형식이 올바르지 않습니다.");
  }

  const [profileRes, coursesRes, edgesRes, historyRes, roadmapRes] = await Promise.all([
    db.from("profiles").select("track_ids, current_grade, admission_year").maybeSingle(),
    db.from("courses").select("id, name, credits, target_grade").order("id"),
    db.from("course_prerequisites").select("course_id, prerequisite_id, kind"),
    db.from("course_history").select("course_id, term"),
    roadmapParam
      ? db.from("roadmaps").select("id").eq("id", roadmapParam).maybeSingle()
      : db.from("roadmaps").select("id").order("updated_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const failed = [profileRes, coursesRes, edgesRes, historyRes, roadmapRes].find((r) => r.error);
  if (failed?.error) {
    console.error("[curriculum] query failed:", failed.error.code);
    return jsonError(500, "internal", "노선도 정보를 불러오지 못했습니다.");
  }
  if (!profileRes.data) return jsonError(404, "not_found", "내 정보를 먼저 저장해 주세요.");
  if (roadmapParam && !roadmapRes.data) return jsonError(404, "not_found", "로드맵을 찾을 수 없습니다.");
  const roadmapId = (roadmapRes.data?.id as string | undefined) ?? null;

  const myTracks = ((profileRes.data.track_ids as string[] | null) ?? []).filter((t) => findTrack(t));
  // 현재 학년이 없으면 입학 연도로 계산
  const grade = gradeAtTerm(`${currentAcademicYear()}-1`, {
    currentGrade: (profileRes.data.current_grade as number | null) ?? null,
    admissionYear: (profileRes.data.admission_year as number | null) ?? null,
  });

  // 노선: 공통 + 내 트랙(트랙을 안 골랐으면 4개 트랙 모두)
  const laneTracks = myTracks.length ? TRACKS.filter((t) => myTracks.includes(t.id)) : [...TRACKS];
  const lanes = [{ id: "common", name: "공통" }, ...laneTracks.map((t) => ({ id: t.id, name: t.name }))];
  const laneIds = new Set(lanes.map((l) => l.id));

  // 상태: 로드맵 할 일 → 이수 기록(이수 기록이 있으면 done)
  const status = new Map<string, { status: Status; term: string | null }>();
  const raise = (id: string, next: Status, term: string | null) => {
    const current = status.get(id);
    if (!current || STATUS_RANK[next] > STATUS_RANK[current.status]) status.set(id, { status: next, term });
  };
  if (roadmapId) {
    const { data: todos, error } = await db
      .from("todos")
      .select("course_id, status, term")
      .eq("roadmap_id", roadmapId)
      .eq("type", "course");
    if (error) {
      console.error("[curriculum] todos query failed:", error.code);
      return jsonError(500, "internal", "로드맵 과목을 불러오지 못했습니다.");
    }
    for (const t of todos) raise(t.course_id as string, t.status as Status, t.term as string);
  }
  for (const h of historyRes.data ?? []) raise(h.course_id as string, "done", h.term as string);

  const nodes = (coursesRes.data ?? [])
    .map((c) => {
      const lane = courseTrackId(c.id as string) ?? "common";
      const s = status.get(c.id as string);
      return {
        id: c.id as string,
        name: c.name as string,
        credits: Number(c.credits),
        lane,
        targetGrade: (c.target_grade as number | null) ?? null,
        status: s?.status ?? ("none" as Status),
        term: s?.term ?? null,
      };
    })
    .filter((n) => laneIds.has(n.lane))
    .sort((a, b) => (a.targetGrade ?? 9) - (b.targetGrade ?? 9) || a.id.localeCompare(b.id));
  const nodeById = new Map(nodes.map((n) => [n.id, n]));

  const edges = (edgesRes.data ?? [])
    .filter((e) => nodeById.has(e.course_id as string) && nodeById.has(e.prerequisite_id as string))
    .map((e) => ({ from: e.prerequisite_id as string, to: e.course_id as string, kind: e.kind as "required" | "recommended" }));

  // 다음 추천 과목: 이수·계획 전, 필수 선수과목은 모두 이수, 대상 학년이 내 학년 이하(또는 전학년)
  const prereqsOf = (id: string) => edges.filter((e) => e.to === id);
  const next = nodes
    .filter((n) => n.status === "none")
    .filter((n) => !grade || n.targetGrade === null || n.targetGrade <= grade)
    .map((n) => {
      const pre = prereqsOf(n.id);
      const done = pre.filter((e) => nodeById.get(e.from)?.status === "done");
      const missing = pre.filter((e) => nodeById.get(e.from)?.status !== "done");
      const missingRequired = missing.filter((e) => e.kind === "required");
      return { node: n, pre, done, missing, missingRequired };
    })
    .filter((x) => x.missingRequired.length === 0)
    .sort(
      (a, b) =>
        a.missing.length - b.missing.length ||
        b.done.length - a.done.length ||
        gradeDistance(a.node.targetGrade, grade) - gradeDistance(b.node.targetGrade, grade) ||
        a.node.id.localeCompare(b.node.id),
    )
    .slice(0, NEXT_COUNT)
    .map(({ node, pre, done, missing }) => ({
      courseId: node.id,
      name: node.name,
      lane: node.lane,
      targetGrade: node.targetGrade,
      prerequisites: pre.map((e) => ({
        id: e.from,
        name: nodeById.get(e.from)!.name,
        kind: e.kind,
        done: nodeById.get(e.from)!.status === "done",
      })),
      reason: nextReason(
        done.map((e) => nodeById.get(e.from)!.name),
        missing.map((e) => nodeById.get(e.from)!.name),
      ),
    }));

  const summary = {
    total: nodes.length,
    done: nodes.filter((n) => n.status === "done").length,
    inProgress: nodes.filter((n) => n.status === "in_progress").length,
    planned: nodes.filter((n) => n.status === "planned").length,
  };

  return Response.json({ grade, roadmapId, lanes, nodes, edges, next, summary });
}
