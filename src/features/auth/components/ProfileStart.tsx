"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { EntryShell } from "@/components/layout/EntryShell";
import { ApiErrorNotice, ApiGate } from "@/components/layout/ApiState";
import { Button, ButtonLink, Field, Notice } from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import { api, toApiError, type ApiError } from "@/lib/client/api";
import { useMe, type Profile } from "@/lib/client/data";
import { admissionYears, majors, TRACK_OPTIONS } from "@/features/roadmap/model/mock-data";

export function majorName(id: string | undefined) {
  return majors.find((major) => major.id === id)?.label ?? id ?? "";
}

export function ProfileStart({ configured }: { configured: boolean }) {
  const router = useRouter();
  const me = useMe();
  const [editing, setEditing] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function logout() {
    if (!configured) {
      router.push(ROUTES.HOME);
      return;
    }
    setPending(true);
    try {
      await api("/api/logout", { method: "POST", timeoutMs: 15000 });
      router.push(ROUTES.HOME);
      router.refresh();
    } catch {
      setError("로그아웃하지 못했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setPending(false);
    }
  }
  const profile = me.data?.profile;
  if (me.data && (!profile || editing)) {
    return (
      <ProfileForm
        initial={profile ?? null}
        onSaved={() => {
          setEditing(false);
          me.reload();
        }}
        onCancel={profile ? () => setEditing(false) : undefined}
      />
    );
  }
  const tracks = profile?.trackIds
    .map((id) => TRACK_OPTIONS.find((t) => t.id === id)?.name ?? id)
    .join(", ");
  return (
    <EntryShell
      section="내 정보"
      title={profile ? `${profile.name}님, 어디서 시작할까요?` : "어디서 시작할까요?"}
      description={
        profile
          ? [
              majorName(profile.majorId),
              `${profile.admissionYear}학번`,
              profile.currentGrade && `${profile.currentGrade}학년`,
              tracks && `트랙 ${tracks}`,
            ]
              .filter(Boolean)
              .join("　·　")
          : "내 정보를 불러오고 있어요"
      }
    >
      <ApiGate loading={me.loading && !me.data} error={me.error} onRetry={me.reload} title="내 정보를 불러오고 있어요">
        <ButtonLink variant="primary" href={ROUTES.CAREER_TRACKS}>
          1학년　관심 분야로 트랙 찾기
        </ButtonLink>
        <ButtonLink href={ROUTES.CAREER_JOBS}>2학년　내게 맞는 직무 찾기</ButtonLink>
        <ButtonLink href={ROUTES.ROADMAP}>기존 로드맵 열기</ButtonLink>
        <Button variant="secondary" onClick={() => setEditing(true)}>
          내 정보 수정
        </Button>
        <Button variant="secondary" onClick={logout} disabled={pending}>
          {pending ? "로그아웃 중…" : "로그아웃"}
        </Button>
        {error && <Notice error>{error}</Notice>}
      </ApiGate>
    </EntryShell>
  );
}

function ProfileForm({
  initial,
  onSaved,
  onCancel,
}: {
  initial: Profile | null;
  onSaved: () => void;
  onCancel?: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [majorId, setMajorId] = useState(initial?.majorId ?? majors[0].id);
  const [admissionYear, setAdmissionYear] = useState(String(initial?.admissionYear ?? "2026"));
  const [trackIds, setTrackIds] = useState<string[]>(initial?.trackIds ?? []);
  const toggleTrack = (id: string) =>
    setTrackIds((list) => (list.includes(id) ? list.filter((t) => t !== id) : list.length < 2 ? [...list, id] : list));
  const [currentGrade, setCurrentGrade] = useState(String(initial?.currentGrade ?? 1));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      await api("/api/me", {
        method: "POST",
        body: {
          name: name.trim(),
          majorId,
          admissionYear: Number(admissionYear),
          currentGrade: Number(currentGrade),
          trackIds,
        },
      });
      onSaved();
    } catch (e) {
      setError(toApiError(e));
    } finally {
      setPending(false);
    }
  }
  return (
    <EntryShell
      section="내 정보"
      title={initial ? "내 정보 수정" : "처음 오셨네요! 학업 정보를 알려 주세요"}
      description="전공과 입학년도로 졸업요건을, 학년으로 시작 화면을 정합니다."
    >
      <form className="advisor-stack advisor-stack-tight" onSubmit={submit}>
        <Field label="이름(화면 표시용)" htmlFor="profile-name">
          <input
            id="profile-name"
            className="advisor-input"
            required
            maxLength={50}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Field label="전공" htmlFor="profile-major">
          <select id="profile-major" className="advisor-input" value={majorId} onChange={(e) => setMajorId(e.target.value)}>
            {majors.map((major) => (
              <option key={major.id} value={major.id}>
                {major.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="입학년도" htmlFor="profile-year">
          <select
            id="profile-year"
            className="advisor-input"
            value={admissionYear}
            onChange={(e) => setAdmissionYear(e.target.value)}
          >
            {admissionYears.map((year) => (
              <option key={year} value={year}>
                {year}학번
              </option>
            ))}
          </select>
        </Field>
        <Field label="현재 학년" htmlFor="profile-grade">
          <select
            id="profile-grade"
            className="advisor-input"
            value={currentGrade}
            onChange={(e) => setCurrentGrade(e.target.value)}
          >
            {[1, 2, 3, 4].map((grade) => (
              <option key={grade} value={grade}>
                {grade}학년
              </option>
            ))}
          </select>
        </Field>
        {majorId === "cse" && (
          <fieldset className="advisor-stack advisor-stack-tight">
            <legend className="advisor-strong">내 트랙 (최대 2개 · 졸업요건 계산에 사용)</legend>
            <div className="advisor-row">
              {TRACK_OPTIONS.map((track) => (
                <button
                  type="button"
                  key={track.id}
                  className={`advisor-tab advisor-tab-soft ${trackIds.includes(track.id) ? "is-active" : ""}`}
                  aria-pressed={trackIds.includes(track.id)}
                  disabled={!trackIds.includes(track.id) && trackIds.length >= 2}
                  onClick={() => toggleTrack(track.id)}
                >
                  {track.name}
                </button>
              ))}
            </div>
            <p className="advisor-caption">
              {trackIds.length === 2
                ? "트랙 2개를 골랐어요. 트랙별 전공필수 달성률을 보여 드립니다."
                : "아직 정하지 않았다면 비워 두고, 트랙 탐색에서 추천받은 뒤 저장해도 됩니다."}
            </p>
          </fieldset>
        )}
        {error && <ApiErrorNotice error={error} />}
        <Button type="submit" variant="primary" disabled={pending || !name.trim()}>
          {pending ? "저장 중…" : "저장하고 시작하기"}
        </Button>
        {onCancel && (
          <Button variant="secondary" onClick={onCancel}>
            취소
          </Button>
        )}
      </form>
    </EntryShell>
  );
}
