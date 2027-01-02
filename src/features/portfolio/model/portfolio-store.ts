"use client";

// 포트폴리오 활동 저장소. 예전에는 브라우저 저장소의 예시 활동을 썼지만, 지금은 서버 API
// (/api/activities, /api/files)에서 불러오고 저장한다. 화면은 예전과 같은 Activity 모양으로 읽는다.
import { useEffect, useSyncExternalStore } from "react";
import { api, ApiError, toApiError } from "@/lib/client/api";
import { student, setPortfolioTerms, type Activity, type Kind } from "./portfolio-mock";

// ---- API 형식(백엔드 API 변경 요청서 6.2) ----
type ApiType = "PROJECT" | "AWARD" | "CERTIFICATE";
interface ApiActivity {
  id: string;
  type: ApiType;
  term: string | null;
  title: string;
  // PROJECT
  startDate?: string | null;
  endDate?: string | null;
  role?: string | null;
  teamSize?: string | null;
  description?: string | null;
  link?: string | null;
  images?: { fileId: string; caption: string | null; url: string | null }[];
  attachment?: { fileId: string; fileName: string; url: string | null } | null;
  awardIds?: string[];
  // AWARD
  awardName?: string | null;
  awardDate?: string | null;
  organizer?: string | null;
  awardType?: "INDIVIDUAL" | "TEAM" | null;
  projectId?: string | null;
  entryName?: string | null;
  // CERTIFICATE
  issuer?: string | null;
  acquiredDate?: string | null;
  expirationDate?: string | null;
  certificateNumber?: string | null;
}
export interface UploadedFile {
  fileId: string;
  fileName: string;
  contentType: string;
  url: string | null;
}

const opt = (value: string | null | undefined) => value ?? undefined;

function fromApi(a: ApiActivity): Activity {
  const kind = a.type.toLowerCase() as Kind;
  const base = { id: a.id, kind, term: a.term ?? "", title: a.title };
  if (kind === "project")
    return {
      ...base,
      date: a.startDate ?? "",
      end: opt(a.endDate),
      role: opt(a.role),
      team: opt(a.teamSize),
      description: opt(a.description),
      link: opt(a.link),
      photos: (a.images ?? []).map((p) => ({
        caption: p.caption ?? "",
        src: p.url ?? undefined,
        fileId: p.fileId,
      })),
      file: a.attachment
        ? { name: a.attachment.fileName, src: a.attachment.url ?? undefined, fileId: a.attachment.fileId }
        : undefined,
    };
  if (kind === "award")
    return {
      ...base,
      date: a.awardDate ?? "",
      prize: opt(a.awardName),
      organizer: opt(a.organizer),
      team: a.awardType === "TEAM" ? "팀" : a.awardType === "INDIVIDUAL" ? "개인" : undefined,
      description: opt(a.description),
      projectId: opt(a.projectId),
      entry: a.entryName ?? undefined,
    };
  return {
    ...base,
    date: a.acquiredDate ?? "",
    organizer: opt(a.issuer),
    expires: opt(a.expirationDate),
    number: opt(a.certificateNumber),
    link: opt(a.link),
  };
}

const orNull = (value: string | undefined) => (value && value.trim() ? value.trim() : null);

/** 화면 Activity → 저장 요청 본문 */
function toApi(a: Activity, awardIds: string[]) {
  const base = { type: a.kind.toUpperCase() as ApiType, term: a.term || null, title: a.title.trim() };
  if (a.kind === "project")
    return {
      ...base,
      startDate: orNull(a.date),
      endDate: orNull(a.end),
      role: orNull(a.role),
      teamSize: orNull(a.team),
      description: orNull(a.description),
      link: orNull(a.link),
      images: (a.photos ?? [])
        .filter((p) => p.fileId)
        .map((p, i) => ({ fileId: p.fileId, caption: p.caption?.trim() || null, sortOrder: i })),
      attachmentId: a.file?.fileId ?? null,
      awardIds,
    };
  if (a.kind === "award")
    return {
      ...base,
      awardName: orNull(a.prize),
      awardDate: orNull(a.date),
      organizer: orNull(a.organizer),
      awardType: a.team ? (/팀|단체|team/i.test(a.team) ? "TEAM" : "INDIVIDUAL") : null,
      description: orNull(a.description),
      projectId: a.projectId ?? null,
      entryName: a.projectId ? null : orNull(a.entry),
    };
  return {
    ...base,
    issuer: orNull(a.organizer),
    acquiredDate: orNull(a.date),
    expirationDate: orNull(a.expires),
    certificateNumber: orNull(a.number),
    link: orNull(a.link),
  };
}

// ---- 저장소 ----
type Status = "loading" | "ready" | "unauth" | "error";
interface Store {
  status: Status;
  error: string;
  items: Activity[];
  /** 목표 직무 ID(대표 로드맵 직무 > 희망 직무) */
  jobId: string | null;
  jobs: { id: string; name: string }[];
}
let store: Store = { status: "loading", error: "", items: [], jobId: null, jobs: [] };
const serverStore = store;
const listeners = new Set<() => void>();
let loadedOnce = false;
function set(patch: Partial<Store>) {
  store = { ...store, ...patch };
  listeners.forEach((fn) => fn());
}
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

interface MeResponse {
  email: string | null;
  profile: {
    name: string;
    majorId: string;
    admissionYear: number;
    currentGrade: number | null;
    targetJobId: string | null;
  } | null;
}

async function load() {
  try {
    const [me, activities, roadmaps, jobs, majors, config] = await Promise.all([
      api<MeResponse>("/api/me"),
      api<{ items: ApiActivity[] }>("/api/activities"),
      api<{ items: { id: string; jobId: string }[]; primaryRoadmapId: string | null }>("/api/roadmaps"),
      api<{ items: { id: string; name: string }[] }>("/api/jobs"),
      api<{ items: { id: string; name: string; departmentName?: string }[] }>("/api/majors"),
      api<{ currentTerm: string }>("/api/academic-config"),
    ]);
    const items = activities.items.map(fromApi);
    const profile = me.profile;
    const primary =
      roadmaps.items.find((r) => r.id === roadmaps.primaryRoadmapId) ?? roadmaps.items[0];
    const jobId = primary?.jobId ?? profile?.targetJobId ?? null;
    const major = majors.items.find((m) => m.id === profile?.majorId);
    const thisYear = Number(config.currentTerm.slice(0, 4));
    const admissionYear = profile?.admissionYear ?? thisYear;
    const grade =
      profile?.currentGrade ?? Math.min(4, Math.max(1, thisYear - admissionYear + 1));
    Object.assign(student, {
      name: profile?.name ?? "이름 미입력",
      email: me.email ?? "",
      major: major?.departmentName ?? major?.name ?? profile?.majorId ?? "",
      grade,
      admissionYear,
      currentTerm: config.currentTerm,
      job: jobs.items.find((j) => j.id === jobId)?.name ?? "목표 직무 미정",
    });
    setPortfolioTerms(admissionYear, items.map((a) => a.term).filter(Boolean));
    set({
      status: "ready",
      error: "",
      items,
      jobId,
      jobs: jobs.items.filter((j) => j.id !== "test-job"),
    });
  } catch (error) {
    const e = toApiError(error);
    set({ status: e.status === 401 ? "unauth" : "error", error: e.message });
  }
}
export function reloadActivities() {
  loadedOnce = true;
  return load();
}
export function usePortfolioStore() {
  const value = useSyncExternalStore(subscribe, () => store, () => serverStore);
  useEffect(() => {
    if (!loadedOnce) void reloadActivities();
  }, []);
  return value;
}
export function useActivities() {
  return usePortfolioStore().items;
}

export type Saved = { ok: true; id: string } | { ok: false; error: ApiError };

/** 활동 추가(id 없음) 또는 수정. 프로젝트면 awardIds 로 연결할 수상 내역을 함께 저장한다. */
export async function saveActivity(a: Activity, awardIds: string[]): Promise<Saved> {
  try {
    const body = toApi(a, awardIds);
    const saved = a.id
      ? await api<ApiActivity>(`/api/activities/${a.id}`, { method: "PATCH", body })
      : await api<ApiActivity>("/api/activities", { method: "POST", body });
    await load();
    return { ok: true, id: saved.id };
  } catch (error) {
    return { ok: false, error: toApiError(error) };
  }
}
export async function deleteActivity(id: string): Promise<Saved> {
  try {
    await api(`/api/activities/${id}`, { method: "DELETE" });
    await load();
    return { ok: true, id };
  } catch (error) {
    return { ok: false, error: toApiError(error) };
  }
}
/** 사진·첨부파일 업로드(POST /api/files). 활동을 저장할 때 fileId 로 연결한다. */
export async function uploadFile(file: File): Promise<UploadedFile> {
  const form = new FormData();
  form.append("file", file);
  return api<UploadedFile>("/api/files", { method: "POST", body: form, timeoutMs: 60000 });
}
