"use client";

// 내 포트폴리오: 활동(프로젝트·수상·자격증)을 학기별로 보고 추가·수정한다. (Figma 포폴 화면 01·02·03·05)
import { useState, type FormEvent } from "react";
import { AdvisorShell } from "@/components/layout/AdvisorShell";
import { ApiErrorNotice, ApiGate } from "@/components/layout/ApiState";
import { Button, ButtonLink, Card, ConfirmDialog, EmptyState, Field, Notice } from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import { api, toApiError, type ApiError } from "@/lib/client/api";
import {
  activityDate,
  KIND_LABELS,
  termLabel,
  useActivities,
  useCurrentRoadmap,
  type Activity,
  type ActivityKind,
} from "@/lib/client/data";

type Filter = "all" | ActivityKind;
const NO_TERM = "none";

export function ActivityBoard() {
  const { activities, data, loading, error, reload } = useActivities();
  const { roadmap } = useCurrentRoadmap();
  const [filter, setFilter] = useState<Filter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ activity: Activity | null; term: string | null } | null>(null);
  const selected = activities.find((a) => a.id === selectedId) ?? null;
  const visible = activities.filter((a) => filter === "all" || a.kind === filter);
  const terms = [...new Set([...(roadmap?.terms.map((t) => t.term) ?? []), ...activities.map((a) => a.term ?? NO_TERM)])]
    .filter((t) => t !== NO_TERM)
    .sort();
  if (activities.some((a) => !a.term)) terms.push(NO_TERM);
  const count = (kind: Filter) => (kind === "all" ? activities.length : activities.filter((a) => a.kind === kind).length);

  return (
    <AdvisorShell
      title="내 포트폴리오"
      description="프로젝트, 수상 내역, 자격증을 학기별로 기록하고 포트폴리오로 내보냅니다."
      activeHref={ROUTES.PORTFOLIO}
      actions={
        <>
          <Button variant="secondary" onClick={() => setEditing({ activity: null, term: null })}>
            + 활동 추가
          </Button>
          <ButtonLink variant="primary" href={ROUTES.PORTFOLIO_EXPORT}>
            포트폴리오 내보내기
          </ButtonLink>
        </>
      }
    >
      <ApiGate loading={loading && !data} error={error} onRetry={reload} title="활동 기록을 불러오고 있어요">
        <div className="advisor-row" role="group" aria-label="활동 유형 필터">
          {(["all", "project", "award", "certificate"] as Filter[]).map((kind) => (
            <button
              key={kind}
              className={`advisor-tab advisor-tab-soft ${filter === kind ? "is-active" : ""}`}
              aria-pressed={filter === kind}
              onClick={() => setFilter(kind)}
            >
              {kind === "all" ? "전체" : KIND_LABELS[kind]} {count(kind)}
            </button>
          ))}
        </div>
        <div className="activity-layout mt-3">
          <div>
            {terms.length ? (
              <div className="activity-board" aria-label="학기별 활동">
                {terms.map((term) => {
                  const items = visible.filter((a) => (a.term ?? NO_TERM) === term);
                  return (
                    <section className="activity-column" key={term} aria-label={term === NO_TERM ? "학기 미정" : termLabel(term)}>
                      <div className="activity-column-head">
                        <strong>{term === NO_TERM ? "학기 미정" : termLabel(term)}</strong>
                        <span className="advisor-caption">{items.length}건</span>
                      </div>
                      {items.map((a) => (
                        <button
                          key={a.id}
                          className={`activity-card is-${a.kind} ${selectedId === a.id ? "is-selected" : ""}`}
                          onClick={() => {
                            setSelectedId(a.id);
                            setEditing(null);
                          }}
                          aria-pressed={selectedId === a.id}
                        >
                          <span className="advisor-row advisor-between">
                            <span className="activity-card-kind">
                              {KIND_LABELS[a.kind]}
                              {a.kind === "award" && a.awardRank ? ` · ${a.awardRank}` : ""}
                            </span>
                            <span className="advisor-caption">{activityDate(a)}</span>
                          </span>
                          <strong>{a.title}</strong>
                          <span className="advisor-caption">
                            {a.kind === "project"
                              ? [a.role, a.teamSize].filter(Boolean).join(" · ")
                              : (a.organization ?? "")}
                            {a.photos.length ? ` · 사진 ${a.photos.length}` : ""}
                          </span>
                        </button>
                      ))}
                      {term !== NO_TERM && (
                        <Button variant="secondary" onClick={() => setEditing({ activity: null, term })}>
                          + 이 학기에 활동 추가
                        </Button>
                      )}
                    </section>
                  );
                })}
              </div>
            ) : (
              <EmptyState>
                아직 기록한 활동이 없어요. 오른쪽 위 &quot;+ 활동 추가&quot;로 프로젝트, 수상, 자격증을 기록해 보세요.
              </EmptyState>
            )}
          </div>
          <div>
            {editing ? (
              <ActivityForm
                key={editing.activity?.id ?? `new-${editing.term}`}
                initial={editing.activity}
                defaultTerm={editing.term}
                terms={terms.filter((t) => t !== NO_TERM)}
                projects={activities.filter((a) => a.kind === "project")}
                onDone={(id) => {
                  setEditing(null);
                  if (id) setSelectedId(id);
                  reload();
                }}
                onCancel={() => setEditing(null)}
              />
            ) : selected ? (
              <ActivityDetail
                activity={selected}
                all={activities}
                onEdit={() => setEditing({ activity: selected, term: selected.term })}
                onSelect={setSelectedId}
                onDeleted={() => {
                  setSelectedId(null);
                  reload();
                }}
              />
            ) : (
              <Card title="활동 상세">
                <p className="advisor-caption">왼쪽에서 활동을 누르면 자세한 내용과 결과물 사진을 볼 수 있어요.</p>
              </Card>
            )}
          </div>
        </div>
      </ApiGate>
    </AdvisorShell>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  if (children === null || children === undefined || children === "") return null;
  return (
    <div className="activity-detail-row">
      <span>{label}</span>
      <span>{children}</span>
    </div>
  );
}

function ActivityDetail({
  activity: a,
  all,
  onEdit,
  onSelect,
  onDeleted,
}: {
  activity: Activity;
  all: Activity[];
  onEdit: () => void;
  onSelect: (id: string) => void;
  onDeleted: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const awards = all.filter((x) => x.kind === "award" && x.relatedProjectId === a.id);
  const project = a.relatedProjectId ? all.find((x) => x.id === a.relatedProjectId) : undefined;
  async function remove() {
    setConfirm(false);
    try {
      await api(`/api/activities/${a.id}`, { method: "DELETE" });
      onDeleted();
    } catch (e) {
      setError(toApiError(e));
    }
  }
  return (
    <Card title={a.title}>
      <ConfirmDialog
        open={confirm}
        title="이 활동을 삭제할까요?"
        description="올린 사진과 첨부파일도 함께 삭제되며 되돌릴 수 없습니다."
        confirmLabel="삭제"
        onConfirm={remove}
        onClose={() => setConfirm(false)}
      />
      <p className="advisor-caption">
        {a.term ? termLabel(a.term) : "학기 미정"} / {KIND_LABELS[a.kind]}
      </p>
      <div className="advisor-stack advisor-stack-tight">
        {a.kind === "project" ? (
          <>
            <Row label="참여 기간">{[a.startedOn, a.endedOn].filter(Boolean).join(" – ")}</Row>
            <Row label="담당 역할">{[a.role, a.teamSize].filter(Boolean).join(" · ")}</Row>
            <Row label="주요 기여">{a.description}</Row>
          </>
        ) : (
          <>
            <Row label={a.kind === "award" ? "수상일" : "취득일"}>{a.achievedOn}</Row>
            <Row label={a.kind === "award" ? "주최 기관" : "발급 기관"}>{a.organization}</Row>
            {a.kind === "award" && (
              <>
                <Row label="상명·등급">{a.awardRank}</Row>
                <Row label="수상 구분">{a.awardType === "team" ? "팀 수상" : a.awardType === "individual" ? "개인 수상" : null}</Row>
                <Row label="출품작">
                  {project && (
                    <button type="button" className="advisor-text-link" onClick={() => onSelect(project.id)}>
                      {project.title}
                    </button>
                  )}
                </Row>
              </>
            )}
            <Row label="내용">{a.description}</Row>
          </>
        )}
        {a.photos.length > 0 && (
          <div>
            <strong className="advisor-caption">결과물 사진</strong>
            <div className="activity-photos mt-3">
              {a.photos.map((p) => (
                <figure key={p.path}>
                  {p.url ? (
                    // 서명된 임시 주소(1시간)라 next/image 최적화 대상에서 뺀다.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.url} alt={p.caption || `${a.title} 결과물 사진`} />
                  ) : (
                    <div className="advisor-caption">사진을 불러오지 못했습니다</div>
                  )}
                  {p.caption && <figcaption>{p.caption}</figcaption>}
                </figure>
              ))}
            </div>
          </div>
        )}
        <Row label="첨부파일">
          {a.attachments.length
            ? a.attachments.map((f) =>
                f.url ? (
                  <a key={f.path} className="advisor-text-link" href={f.url} target="_blank" rel="noopener noreferrer">
                    {f.name ?? "첨부파일"}{" "}
                  </a>
                ) : null,
              )
            : null}
        </Row>
        <Row label="결과물 링크">
          {a.link && (
            <a className="advisor-text-link" href={a.link} target="_blank" rel="noopener noreferrer">
              {a.link}
            </a>
          )}
        </Row>
        {a.kind === "project" && (
          <div>
            <strong className="advisor-caption">연결된 수상 내역 {awards.length}건</strong>
            {awards.map((w) => (
              <p key={w.id} className="advisor-caption">
                <button type="button" className="advisor-text-link" onClick={() => onSelect(w.id)}>
                  {w.title}
                </button>
                {w.awardRank ? ` · ${w.awardRank}` : ""} {w.achievedOn ?? ""}
              </p>
            ))}
            {!awards.length && <p className="advisor-caption">수상을 추가할 때 출품작으로 이 프로젝트를 고르면 연결됩니다.</p>}
          </div>
        )}
      </div>
      {error && <ApiErrorNotice error={error} />}
      <div className="advisor-row advisor-between">
        <Button variant="secondary" onClick={() => setConfirm(true)}>
          삭제
        </Button>
        <Button onClick={onEdit}>수정</Button>
      </div>
    </Card>
  );
}

type Draft = Record<
  | "title"
  | "term"
  | "startedOn"
  | "endedOn"
  | "role"
  | "teamSize"
  | "achievedOn"
  | "organization"
  | "awardRank"
  | "awardType"
  | "relatedProjectId"
  | "description"
  | "link",
  string
>;
type Pending = { file: File; type: "photo" | "attachment"; caption: string };

function ActivityForm({
  initial,
  defaultTerm,
  terms,
  projects,
  onDone,
  onCancel,
}: {
  initial: Activity | null;
  defaultTerm: string | null;
  terms: string[];
  projects: Activity[];
  onDone: (id: string | null) => void;
  onCancel: () => void;
}) {
  const [kind, setKind] = useState<ActivityKind>(initial?.kind ?? "project");
  const [draft, setDraft] = useState<Draft>({
    title: initial?.title ?? "",
    term: initial?.term ?? defaultTerm ?? terms[0] ?? "",
    startedOn: initial?.startedOn ?? "",
    endedOn: initial?.endedOn ?? "",
    role: initial?.role ?? "",
    teamSize: initial?.teamSize ?? "",
    achievedOn: initial?.achievedOn ?? "",
    organization: initial?.organization ?? "",
    awardRank: initial?.awardRank ?? "",
    awardType: initial?.awardType ?? "",
    relatedProjectId: initial?.relatedProjectId ?? "",
    description: initial?.description ?? "",
    link: initial?.link ?? "",
  });
  const [existing, setExisting] = useState(initial);
  const [pending, setPending] = useState<Pending[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<ApiError | string | null>(null);
  const set = (key: keyof Draft) => (e: { target: { value: string } }) =>
    setDraft((d) => ({ ...d, [key]: e.target.value }));
  const termOptions = [...new Set([...terms, ...(draft.term ? [draft.term] : [])])].sort();
  const photoCount = (existing?.photos.length ?? 0) + pending.filter((p) => p.type === "photo").length;
  const attachCount = (existing?.attachments.length ?? 0) + pending.filter((p) => p.type === "attachment").length;

  function addFiles(type: "photo" | "attachment", files: FileList | null) {
    if (!files) return;
    const list = [...files];
    const tooBig = list.find((f) => f.size > 4 * 1024 * 1024);
    if (tooBig) {
      setError(`${tooBig.name}: 파일은 4MB 이하만 올릴 수 있습니다.`);
      return;
    }
    const limit = type === "photo" ? 6 - photoCount : 5 - attachCount;
    if (list.length > limit) {
      setError(type === "photo" ? "사진은 최대 6장까지 올릴 수 있습니다." : "첨부는 최대 5개까지 올릴 수 있습니다.");
      return;
    }
    setError(null);
    setPending((p) => [...p, ...list.map((file) => ({ file, type, caption: "" }))]);
  }
  async function removeExisting(path: string) {
    if (!existing) return;
    try {
      const updated = await api<Activity>(`/api/activities/${existing.id}/files?path=${encodeURIComponent(path)}`, {
        method: "DELETE",
      });
      setExisting(updated);
    } catch (e) {
      setError(toApiError(e));
    }
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!draft.title.trim()) return;
    setSaving(true);
    setError(null);
    const fields: Partial<Draft> =
      kind === "project"
        ? { title: draft.title, term: draft.term, startedOn: draft.startedOn, endedOn: draft.endedOn, role: draft.role, teamSize: draft.teamSize, description: draft.description, link: draft.link }
        : kind === "award"
          ? { title: draft.title, term: draft.term, achievedOn: draft.achievedOn, organization: draft.organization, awardRank: draft.awardRank, awardType: draft.awardType, relatedProjectId: draft.relatedProjectId, description: draft.description, link: draft.link }
          : { title: draft.title, term: draft.term, achievedOn: draft.achievedOn, organization: draft.organization, description: draft.description, link: draft.link };
    try {
      const saved = initial
        ? await api<Activity>(`/api/activities/${initial.id}`, { method: "PATCH", body: fields })
        : await api<Activity>("/api/activities", { method: "POST", body: { kind, ...fields } });
      const failed: string[] = [];
      for (const p of pending) {
        const form = new FormData();
        form.set("file", p.file);
        form.set("type", p.type);
        form.set("caption", p.caption);
        const res = await fetch(`/api/activities/${saved.id}/files`, { method: "POST", body: form }).catch(() => null);
        if (!res?.ok) {
          const msg = (await res?.json().catch(() => null))?.error?.message;
          failed.push(`${p.file.name}${msg ? `(${msg})` : ""}`);
        }
      }
      if (failed.length) {
        setExisting(await api<Activity>("/api/activities").then(() => saved).catch(() => saved));
        setPending([]);
        setError(`활동은 저장했지만 올리지 못한 파일이 있습니다: ${failed.join(", ")}`);
        setSaving(false);
        return;
      }
      onDone(saved.id);
    } catch (e) {
      setError(toApiError(e));
      setSaving(false);
    }
  }
  const isProject = kind === "project";
  return (
    <Card title={initial ? `${KIND_LABELS[kind]} 수정` : "활동 추가"}>
      <form className="advisor-stack advisor-stack-tight" onSubmit={submit}>
        {!initial && (
          <div className="advisor-row" role="group" aria-label="활동 유형">
            {(Object.keys(KIND_LABELS) as ActivityKind[]).map((k) => (
              <button
                type="button"
                key={k}
                className={`advisor-tab advisor-tab-soft ${kind === k ? "is-active" : ""}`}
                aria-pressed={kind === k}
                onClick={() => setKind(k)}
              >
                {KIND_LABELS[k]}
              </button>
            ))}
          </div>
        )}
        <Field label="활동 학기" htmlFor="act-term">
          <select id="act-term" className="advisor-input" value={draft.term} onChange={set("term")}>
            <option value="">학기 미정</option>
            {termOptions.map((t) => (
              <option key={t} value={t}>
                {termLabel(t)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={isProject ? "프로젝트명" : kind === "award" ? "대회명" : "자격증명"} htmlFor="act-title">
          <input id="act-title" className="advisor-input" required maxLength={100} value={draft.title} onChange={set("title")} />
        </Field>
        {isProject ? (
          <>
            <div className="advisor-field-grid">
              <Field label="시작일" htmlFor="act-start">
                <input id="act-start" type="date" className="advisor-input" value={draft.startedOn} onChange={set("startedOn")} />
              </Field>
              <Field label="종료일" htmlFor="act-end">
                <input id="act-end" type="date" className="advisor-input" value={draft.endedOn} onChange={set("endedOn")} />
              </Field>
              <Field label="담당 역할" htmlFor="act-role">
                <input id="act-role" className="advisor-input" maxLength={100} value={draft.role} onChange={set("role")} placeholder="예: 서버 개발" />
              </Field>
              <Field label="팀 규모" htmlFor="act-team">
                <input id="act-team" className="advisor-input" maxLength={50} value={draft.teamSize} onChange={set("teamSize")} placeholder="예: 4인 팀" />
              </Field>
            </div>
            <Field label="주요 기여와 개선 과정" htmlFor="act-desc">
              <textarea
                id="act-desc"
                className="advisor-input"
                rows={6}
                maxLength={5000}
                value={draft.description}
                onChange={set("description")}
                placeholder={"어떤 불편이나 기술적인 문제가 있었나요?\n팀에서 내가 맡은 부분은 무엇이고, 어떤 방법으로 개선했나요?\n개선 전후에 무엇이 달라졌나요? 테스트 결과나 수치가 있다면 함께 적어 주세요."}
              />
            </Field>
          </>
        ) : (
          <>
            <div className="advisor-field-grid">
              {kind === "award" && (
                <Field label="상명 / 등급" htmlFor="act-rank">
                  <input id="act-rank" className="advisor-input" maxLength={100} value={draft.awardRank} onChange={set("awardRank")} placeholder="예: 최우수상" />
                </Field>
              )}
              <Field label={kind === "award" ? "수상일" : "취득일"} htmlFor="act-date">
                <input id="act-date" type="date" className="advisor-input" value={draft.achievedOn} onChange={set("achievedOn")} />
              </Field>
              <Field label={kind === "award" ? "주최 기관" : "발급 기관"} htmlFor="act-org">
                <input id="act-org" className="advisor-input" maxLength={100} value={draft.organization} onChange={set("organization")} />
              </Field>
              {kind === "award" && (
                <Field label="수상 구분" htmlFor="act-type">
                  <select id="act-type" className="advisor-input" value={draft.awardType} onChange={set("awardType")}>
                    <option value="">선택 안 함</option>
                    <option value="team">팀 수상</option>
                    <option value="individual">개인 수상</option>
                  </select>
                </Field>
              )}
            </div>
            {kind === "award" && (
              <Field label="출품작 (선택) · 내 프로젝트에서 선택" htmlFor="act-project">
                <select id="act-project" className="advisor-input" value={draft.relatedProjectId} onChange={set("relatedProjectId")}>
                  <option value="">선택 안 함</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <Field label={kind === "award" ? "수상 내용" : "메모 (선택)"} htmlFor="act-desc">
              <textarea id="act-desc" className="advisor-input" rows={3} maxLength={5000} value={draft.description} onChange={set("description")} />
            </Field>
          </>
        )}
        <Field label="결과물 링크 (선택)" htmlFor="act-link">
          <input id="act-link" type="url" className="advisor-input" maxLength={2048} value={draft.link} onChange={set("link")} placeholder="https://" />
        </Field>
        {isProject && (
          <Field label={`결과물 사진 (선택) · ${photoCount}/6장, 장당 4MB`} htmlFor="act-photos">
            <input
              id="act-photos"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={(e) => {
                addFiles("photo", e.target.files);
                e.target.value = "";
              }}
            />
          </Field>
        )}
        <Field label={`첨부파일 (선택) · PDF·사진 ${attachCount}/5개, 4MB`} htmlFor="act-files">
          <input
            id="act-files"
            type="file"
            accept="application/pdf,image/jpeg,image/png,image/webp"
            multiple
            onChange={(e) => {
              addFiles("attachment", e.target.files);
              e.target.value = "";
            }}
          />
        </Field>
        {(existing?.photos.length || existing?.attachments.length || pending.length) ? (
          <div className="advisor-inset advisor-stack advisor-stack-tight">
            {existing?.photos.map((p) => (
              <div className="advisor-row advisor-between" key={p.path}>
                <span className="advisor-caption">사진 · {p.caption || "설명 없음"}</span>
                <button type="button" className="advisor-remove" onClick={() => removeExisting(p.path)}>
                  삭제
                </button>
              </div>
            ))}
            {existing?.attachments.map((f) => (
              <div className="advisor-row advisor-between" key={f.path}>
                <span className="advisor-caption">첨부 · {f.name}</span>
                <button type="button" className="advisor-remove" onClick={() => removeExisting(f.path)}>
                  삭제
                </button>
              </div>
            ))}
            {pending.map((p, i) => (
              <div className="advisor-stack advisor-stack-tight" key={`${p.file.name}-${i}`}>
                <div className="advisor-row advisor-between">
                  <span className="advisor-caption">
                    올릴 {p.type === "photo" ? "사진" : "첨부"} · {p.file.name}
                  </span>
                  <button type="button" className="advisor-remove" onClick={() => setPending((list) => list.filter((_, j) => j !== i))}>
                    빼기
                  </button>
                </div>
                {p.type === "photo" && (
                  <input
                    className="advisor-input"
                    maxLength={100}
                    aria-label={`${p.file.name} 사진 설명`}
                    placeholder="이 사진이 보여 주는 기능 (예: 검색 화면)"
                    value={p.caption}
                    onChange={(e) =>
                      setPending((list) => list.map((x, j) => (j === i ? { ...x, caption: e.target.value } : x)))
                    }
                  />
                )}
              </div>
            ))}
          </div>
        ) : null}
        {typeof error === "string" ? <Notice error>{error}</Notice> : error && <ApiErrorNotice error={error} />}
        <div className="advisor-row advisor-between">
          <Button variant="secondary" onClick={() => (error && existing ? onDone(existing.id) : onCancel())}>
            {error && existing ? "닫기" : "취소"}
          </Button>
          <Button type="submit" disabled={saving || !draft.title.trim()}>
            {saving ? "저장 중…" : initial ? "저장" : "추가하기"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
