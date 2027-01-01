"use client";
// 포트폴리오 화면 데이터: 서버 API(/api/me, /api/activities, /api/roadmaps, /api/jobs)에서 불러오고
// 화면용 Activity 형식(portfolio-mock.ts)으로 바꿔 둔다. 저장·삭제도 서버 API로 보낸다.
import { useEffect, useSyncExternalStore } from "react";
import { api, ApiError, toApiError } from "@/lib/client/api";
import { majors } from "@/features/roadmap/model/mock-data";
import type { Activity, Kind } from "./portfolio-mock";

type ApiFile = { path: string; caption?: string; name?: string; url: string | null };
type ApiActivity = {
  id: string;
  kind: Kind;
  term: string | null;
  title: string;
  startedOn: string | null;
  endedOn: string | null;
  role: string | null;
  teamSize: string | null;
  achievedOn: string | null;
  organization: string | null;
  awardRank: string | null;
  relatedProjectId: string | null;
  description: string | null;
  link: string | null;
  entryTitle: string | null;
  certNumber: string | null;
  expiresOn: string | null;
  photos: ApiFile[];
  attachments: ApiFile[];
};
type Me = {
  email: string;
  profile: { name: string; majorId: string; admissionYear: number; currentGrade: number | null } | null;
};

export type Student = {
  name: string;
  email: string;
  school: string;
  major: string;
  grade: number;
  admissionYear: number;
  currentTerm: string;
  job: string;
};
export type Term = { id: string; year: number; label: string; subtitle: string };
export type PortfolioState = {
  status: "idle" | "loading" | "ready" | "error";
  error: string;
  needsProfile: boolean;
  items: Activity[];
  student: Student;
  terms: Term[];
  jobs: { id: string; name: string }[];
};

/** 오늘 기준 학기(3~8월 1학기, 9~2월 2학기. 1·2월은 전년도 2학기). 한국 시간 기준. */
export function currentTerm(now = new Date()) {
  const kst = new Date(now.getTime() + 9 * 3600_000);
  const y = kst.getUTCFullYear(),
    m = kst.getUTCMonth() + 1;
  return m >= 3 && m <= 8 ? `${y}-1` : m >= 9 ? `${y}-2` : `${y - 1}-2`;
}

function termInfo(id: string, admissionYear: number): Term {
  const [year, semester] = id.split("-").map(Number);
  const grade = year - admissionYear + 1;
  return {
    id,
    year,
    label: grade >= 1 && grade <= 6 ? `${grade}학년 ${semester}학기` : `${year}년 ${semester}학기`,
    subtitle: `${year}년 ${semester}학기`,
  };
}

/** 1학년 1학기 ~ 4학년 2학기 + 그 밖의 학기에 기록이 있으면 그 학기도 */
function buildTerms(admissionYear: number, items: Activity[]) {
  const ids = new Set<string>();
  for (let g = 0; g < 4; g++) for (const s of [1, 2]) ids.add(`${admissionYear + g}-${s}`);
  for (const a of items) if (/^\d{4}-[12]$/.test(a.term)) ids.add(a.term);
  return [...ids].sort().map((id) => termInfo(id, admissionYear));
}

const now = currentTerm();
const emptyStudent: Student = {
  name: "",
  email: "",
  school: "한성대학교",
  major: "컴퓨터공학부",
  grade: 1,
  admissionYear: Number(now.slice(0, 4)),
  currentTerm: now,
  job: "",
};
const initial: PortfolioState = {
  status: "idle",
  error: "",
  needsProfile: false,
  items: [],
  student: emptyStudent,
  terms: buildTerms(emptyStudent.admissionYear, []),
  jobs: [],
};
let state = initial;
const listeners = new Set<() => void>();
function set(next: Partial<PortfolioState>) {
  state = { ...state, ...next };
  listeners.forEach((fn) => fn());
}
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

function fromApi(x: ApiActivity, fallbackTerm: string): Activity {
  const file = x.attachments[0];
  return {
    id: x.id,
    kind: x.kind,
    term: x.term ?? fallbackTerm,
    title: x.title,
    date: (x.kind === "project" ? x.startedOn : x.achievedOn) ?? "",
    end: x.endedOn ?? undefined,
    role: x.role ?? undefined,
    team: x.teamSize ?? undefined,
    photos: x.photos.map((p) => ({ caption: p.caption ?? "", src: p.url ?? undefined, path: p.path })),
    file: file ? { name: file.name ?? "첨부파일", src: file.url ?? undefined, path: file.path } : undefined,
    organizer: x.organization ?? undefined,
    prize: x.awardRank ?? undefined,
    projectId: x.relatedProjectId ?? undefined,
    entry: x.entryTitle ?? undefined,
    expires: x.expiresOn ?? undefined,
    number: x.certNumber ?? undefined,
    description: x.description ?? undefined,
    link: x.link ?? undefined,
    selected: true,
  };
}

const blank = (v?: string) => v?.trim() || null;
function toApi(a: Activity) {
  const common = { term: a.term, title: a.title.trim(), description: blank(a.description), link: blank(a.link) };
  if (a.kind === "project") {
    return { ...common, startedOn: a.date || null, endedOn: a.end || null, role: blank(a.role), teamSize: blank(a.team) };
  }
  if (a.kind === "award") {
    return {
      ...common,
      achievedOn: a.date || null,
      awardRank: blank(a.prize),
      organization: blank(a.organizer),
      teamSize: blank(a.team),
      relatedProjectId: a.projectId || null,
      entryTitle: a.projectId ? null : blank(a.entry),
    };
  }
  return {
    ...common,
    achievedOn: a.date || null,
    organization: blank(a.organizer),
    expiresOn: a.expires || null,
    certNumber: blank(a.number),
  };
}

export async function loadPortfolio() {
  set({ status: "loading", error: "" });
  try {
    const [me, list, roadmaps, jobs] = await Promise.all([
      api<Me>("/api/me"),
      api<{ items: ApiActivity[] }>("/api/activities"),
      api<{ items: { jobId: string | null }[] }>("/api/roadmaps"),
      api<{ items: { id: string; name: string }[] }>("/api/jobs"),
    ]);
    const p = me.profile;
    const admissionYear = p?.admissionYear ?? emptyStudent.admissionYear;
    const termYear = Number(now.slice(0, 4));
    const student: Student = {
      ...emptyStudent,
      name: p?.name ?? "",
      email: me.email,
      major: majors.find((m) => m.id === p?.majorId)?.label ?? emptyStudent.major,
      grade: p?.currentGrade ?? Math.min(4, Math.max(1, termYear - admissionYear + 1)),
      admissionYear,
      job: jobs.items.find((j) => j.id === roadmaps.items[0]?.jobId)?.name ?? "",
    };
    const items = list.items.map((x) => fromApi(x, now));
    set({
      status: "ready",
      needsProfile: !p,
      items,
      student,
      terms: buildTerms(admissionYear, items),
      jobs: jobs.items.map(({ id, name }) => ({ id, name })),
    });
  } catch (e) {
    set({ status: "error", error: toApiError(e).message });
  }
}

async function reloadItems() {
  const list = await api<{ items: ApiActivity[] }>("/api/activities");
  const items = list.items.map((x) => fromApi(x, now));
  set({ items, terms: buildTerms(state.student.admissionYear, items) });
}

/** data: URL(화면에서 읽은 파일)을 Blob 으로 바꾼다. */
function dataUrlBlob(src: string) {
  const match = /^data:([^;,]+)?(;base64)?,([\s\S]*)$/.exec(src);
  if (!match) throw new ApiError(0, "invalid_input", "파일을 읽을 수 없습니다. 다시 선택해 주세요.");
  const bytes = match[2]
    ? Uint8Array.from(atob(match[3]), (c) => c.charCodeAt(0))
    : new TextEncoder().encode(decodeURIComponent(match[3]));
  return new Blob([bytes], { type: match[1] ?? "application/octet-stream" });
}

async function upload(id: string, type: "photo" | "attachment", src: string, name: string, caption = "") {
  const form = new FormData();
  form.set("type", type);
  form.set("file", dataUrlBlob(src), name);
  if (type === "photo" && caption.trim()) form.set("caption", caption.trim().slice(0, 100));
  let response: Response;
  try {
    response = await fetch(`/api/activities/${id}/files`, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(60000),
    });
  } catch (e) {
    throw toApiError(e);
  }
  if (!response.ok) {
    const e = (await response.json().catch(() => null))?.error;
    throw new ApiError(response.status, e?.code ?? "internal", e?.message ?? "파일을 올리지 못했습니다.");
  }
}

const removeFile = (id: string, path: string) =>
  api(`/api/activities/${id}/files?path=${encodeURIComponent(path)}`, { method: "DELETE" });

/** 활동 저장(추가·수정) + 사진·첨부 반영 + 프로젝트면 연결할 수상 갱신. 끝나면 목록을 다시 불러온다. */
export async function saveActivity(a: Activity, awardIds: string[]) {
  const before = state.items.find((x) => x.id === a.id);
  try {
    const saved = before
      ? await api<ApiActivity>(`/api/activities/${a.id}`, { method: "PATCH", body: toApi(a) })
      : await api<ApiActivity>("/api/activities", { method: "POST", body: { kind: a.kind, ...toApi(a) } });
    const id = saved.id;

    // 사진: 빠진 것 삭제 → 설명 바뀐 것 수정 → 새 사진 올리기
    const photos = a.photos ?? [];
    const kept = new Map(photos.filter((p) => p.path).map((p) => [p.path!, p.caption]));
    for (const p of before?.photos ?? []) if (p.path && !kept.has(p.path)) await removeFile(id, p.path);
    const captions = Object.fromEntries(
      (before?.photos ?? [])
        .filter((p) => p.path && kept.has(p.path) && kept.get(p.path) !== p.caption)
        .map((p) => [p.path!, (kept.get(p.path!) ?? "").slice(0, 100)]),
    );
    if (Object.keys(captions).length) {
      await api(`/api/activities/${id}`, { method: "PATCH", body: { photoCaptions: captions } });
    }
    for (const p of photos) if (!p.path && p.src) await upload(id, "photo", p.src, p.caption || "photo", p.caption);

    // 첨부파일(화면은 1개만 다룬다)
    if (before?.file?.path && a.file?.path !== before.file.path) await removeFile(id, before.file.path);
    if (a.file && !a.file.path && a.file.src) await upload(id, "attachment", a.file.src, a.file.name);

    // 프로젝트에 연결할 수상
    if (a.kind === "project") {
      for (const x of state.items.filter((i) => i.kind === "award")) {
        const want = awardIds.includes(x.id);
        if (want && x.projectId !== id) {
          await api(`/api/activities/${x.id}`, { method: "PATCH", body: { relatedProjectId: id, entryTitle: null } });
        } else if (!want && x.projectId === id) {
          await api(`/api/activities/${x.id}`, { method: "PATCH", body: { relatedProjectId: null } });
        }
      }
    }
    return id;
  } finally {
    await reloadItems().catch(() => undefined);
  }
}

export async function removeActivity(id: string) {
  await api(`/api/activities/${id}`, { method: "DELETE" });
  await reloadItems().catch(() => undefined);
}

export function getPortfolio() {
  return state;
}

/** refresh: 화면 진입 시 서버에서 다시 불러온다(페이지 최상위 컴포넌트에서만 true). */
export function usePortfolio(refresh = false) {
  const snapshot = useSyncExternalStore(subscribe, getPortfolio, () => initial);
  useEffect(() => {
    if (state.status !== "loading" && (refresh || state.status === "idle")) void loadPortfolio();
  }, [refresh]);
  return snapshot;
}

/** 기존 화면 코드 호환: 활동 목록만 */
export function useActivities() {
  return usePortfolio().items;
}
