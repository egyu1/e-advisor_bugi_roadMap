import { jsonError, UUID_PATTERN } from "@/lib/api/http";
import { invalid, nonEmpty, readBody } from "@/lib/api/roadmaps";
import type { AuthContext } from "@/lib/auth";

export const portfolioFields = "id, title, intro, purpose, items, roadmapId:roadmap_id";

export type PortfolioItem = {
  title: string;
  description?: string;
  link?: string;
  selected?: boolean;
};

function validItem(item: PortfolioItem) {
  if (!item || !nonEmpty(item.title) || item.title.length > 200) return false;
  if (item.selected !== undefined && typeof item.selected !== "boolean") return false;
  if (item.description !== undefined &&
      (typeof item.description !== "string" || item.description.length > 5000)) return false;
  if (item.link === undefined || item.link === "") return true;
  if (typeof item.link !== "string" || item.link.length > 2048) return false;
  try {
    return ["http:", "https:"].includes(new URL(item.link).protocol);
  } catch {
    return false;
  }
}

export function portfolioError(error: { code: string }) {
  if (error.code === "23503") return invalid("프로필과 대표 로드맵을 확인해 주세요.");
  if (error.code === "42501") return jsonError(403, "forbidden", "포트폴리오 접근 권한이 없습니다.");
  return jsonError(500, "internal", "포트폴리오를 처리하지 못했습니다.");
}

export function missingPortfolio() {
  return jsonError(404, "not_found", "포트폴리오를 찾을 수 없습니다.");
}

export async function getPortfolio(auth: AuthContext, id: string) {
  if (!UUID_PATTERN.test(id)) return invalid("포트폴리오 ID를 확인해 주세요.");
  const { data, error } = await auth.supabase.from("portfolios").select(portfolioFields)
    .eq("user_id", auth.userId).eq("id", id).maybeSingle();
  if (error) return portfolioError(error);
  return data ?? missingPortfolio();
}

export async function savePortfolio(auth: AuthContext, request: Request, method: "create" | "update", pathId?: string) {
  const body = await readBody(request);
  if (!body) return invalid("JSON 객체를 보내 주세요.");
  const id = pathId ?? body.id;
  const creating = method === "create";
  if (!creating && (typeof id !== "string" || !UUID_PATTERN.test(id) || (body.id && body.id !== id))) {
    return invalid("포트폴리오 ID를 확인해 주세요.");
  }
  const { title, intro, purpose, items, roadmapId } = body;
  const values: Record<string, unknown> = {};
  if (creating || title !== undefined) {
    if (!nonEmpty(title) || title.length > 200) return invalid("제목은 1~200자로 입력해 주세요.");
    values.title = title.trim();
  }
  if (intro !== undefined) {
    if (intro !== null && (typeof intro !== "string" || intro.length > 5000)) return invalid("소개는 5000자 이내로 입력해 주세요.");
    values.intro = intro;
  }
  if (creating || purpose !== undefined) {
    if (purpose !== undefined && purpose !== "career" && purpose !== "counseling") {
      return invalid("목적은 career 또는 counseling을 선택해 주세요.");
    }
    values.purpose = purpose ?? "counseling";
  }
  if (roadmapId !== undefined) {
    if (roadmapId !== null && (typeof roadmapId !== "string" || !UUID_PATTERN.test(roadmapId))) {
      return invalid("대표 로드맵 ID를 확인해 주세요.");
    }
    values.roadmap_id = roadmapId;
  }
  if (items !== undefined) {
    if (!Array.isArray(items) || items.length > 100 || !items.every(validItem) || JSON.stringify(items).length > 100000) {
      return invalid("항목의 제목, 설명, HTTP(S) 링크와 개수(최대 100개)를 확인해 주세요.");
    }
    values.items = items;
  }
  if (!Object.keys(values).length) return invalid("수정할 항목이 없습니다.");
  const table = auth.supabase.from("portfolios");
  const query = creating
    ? table.insert({ ...values, user_id: auth.userId })
    : table.update(values).eq("user_id", auth.userId).eq("id", id);
  const { data, error } = await query.select(portfolioFields).maybeSingle();
  if (error) return portfolioError(error);
  if (!data) return missingPortfolio();
  return Response.json(data, { status: creating ? 201 : 200 });
}
