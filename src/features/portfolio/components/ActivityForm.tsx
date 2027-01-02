import { useState } from "react";
import { Bugi } from "@/components/layout/AdvisorShell";
import {
  Input,
  SearchInput,
  Select,
  Textarea,
  DialogFrame,
  Button,
  Checkbox,
} from "@/components/ui";
import { Picture } from "./ActivityDetail";
import { kinds, labels, terms, type Activity } from "../model/portfolio-mock";
import { linked, nameOf, termOf, webUrl } from "../model/activities";
import { uploadFile } from "../model/portfolio-store";
import { toApiError } from "@/lib/client/api";

const MAX_BYTES = 4 * 1024 * 1024;

export function ActivityForm({
  item,
  items,
  close,
  save,
  error,
}: {
  item: Activity;
  items: Activity[];
  close: () => void;
  save: (activity: Activity, ids: string[]) => void | Promise<void>;
  error: string;
}) {
  const [a, set] = useState(item),
    [ids, setIds] = useState(linked(item, items).map((x) => x.id));
  const [query, search] = useState(""),
    [warning, warn] = useState(""),
    [busy, pending] = useState(false);
  const editing = !!item.id,
    title = editing ? labels[a.kind] + " 수정" : "활동 추가";
  const photos = a.photos ?? [];
  const awards = items.filter((x) => x.kind === "award");
  const firstAward = awards.find((x) => ids.includes(x.id));
  function field(
    key: keyof Activity,
    label: string,
    type = "text",
    required = true,
  ) {
    return (
      <label>
        {label}
        <Input
          type={type}
          value={String(a[key] ?? "")}
          required={required}
          maxLength={type === "url" ? 2048 : 200}
          pattern={type === "text" && required ? ".*\\S.*" : undefined}
          onChange={(e) => set({ ...a, [key]: e.target.value })}
        />
      </label>
    );
  }
  async function attach(file: File, photo: boolean) {
    warn("");
    pending(true);
    try {
      if (photo && !/^image\/(jpeg|png|webp)$/.test(file.type))
        throw Error("JPG, PNG, WebP 사진을 선택해 주세요.");
      if (!photo && !/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(file.type))
        throw Error("PDF 또는 JPG, PNG, WebP 파일을 선택해 주세요.");
      if (file.size > MAX_BYTES) throw Error("파일당 4MB까지 올릴 수 있습니다.");
      // 서버에 먼저 올리고, 활동을 저장할 때 fileId 로 연결한다.
      const uploaded = await uploadFile(file);
      const src = uploaded.url ?? undefined;
      set((prev) =>
        photo
          ? {
              ...prev,
              photos: [
                ...(prev.photos ?? []),
                { src, caption: file.name.replace(/\.[^.]+$/, ""), fileId: uploaded.fileId },
              ],
            }
          : { ...prev, file: { src, name: uploaded.fileName, fileId: uploaded.fileId } },
      );
    } catch (e) {
      warn(e instanceof Error && !("status" in e) ? e.message : toApiError(e).message);
    } finally {
      pending(false);
    }
  }
  return (
    <DialogFrame open onClose={close} aria-label={title} className="pf-modal">
      <header className="pf-between">
        <h2>{title}</h2>
        <Bugi pose={16} />
      </header>
      <form
        className="pf-stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (a.link && !webUrl(a.link))
            return warn("HTTP 또는 HTTPS 링크를 입력해 주세요.");
          if ((a.end || a.expires || a.date) < a.date)
            return warn("종료일은 시작일보다 빠를 수 없습니다.");
          if (a.kind === "project" && !a.description?.trim())
            return warn("주요 기여를 입력해 주세요.");
          void save({ ...a, title: a.title.trim() }, ids);
        }}
      >
        {editing && a.kind === "award" && (
          <small>출품작을 선택하면 프로젝트와 함께 표시돼요.</small>
        )}
        {!editing && (
          <div className="pf-row">
            {kinds.map((k) => (
              <Button
                key={k}
                disabled={busy}
                variant={k === a.kind ? "primary" : "secondary"}
                onClick={() => {
                  if (k !== a.kind) {
                    set({ kind: k, id: "", term: a.term, title: "", date: "" });
                    setIds([]);
                    warn("");
                  }
                }}
              >
                {labels[k]}
              </Button>
            ))}
          </div>
        )}
        <label>
          활동 학기
          <Select
            value={a.term}
            onChange={(e) => set({ ...a, term: e.target.value })}
          >
            {terms.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </Select>
        </label>
        {a.kind === "project" ? (
          <>
            {field("title", "프로젝트명")}
            <div className="pf-pair">
              {field("date", "시작일", "date")}
              {field("end", "종료일", "date")}
            </div>
            <div className="pf-pair">
              {field("role", "담당 역할")}
              {field("team", "팀 규모")}
            </div>
            <label>
              주요 기여와 개선 과정
              <small>
                문제 상황, 직접 한 일, 결과를 구체적으로 적어 주세요.
              </small>
              <Textarea
                required
                rows={10}
                maxLength={5000}
                value={a.description ?? ""}
                placeholder={
                  "어떤 불편이나 기술적인 문제가 있었나요?\n\n팀에서 내가 맡은 부분은 무엇이고, 어떻게 바꿨나요?\n\n개선 전후에 무엇이 달라졌나요? 테스트 결과나 수치가 있다면 함께 적어 주세요."
                }
                onChange={(e) =>
                  set({ ...a, description: e.target.value, reason: undefined })
                }
              />
              <small>{a.description?.length ?? 0}자</small>
            </label>
            {field("link", "결과물 링크 (선택)", "url", false)}
            <div>
              <b>결과물 사진 (선택)</b>
              <small>각 사진이 어떤 기능을 보여 주는지 적어 주세요.</small>
            </div>
            <div className="pf-photos">
              {photos.map((p, i) => (
                <div key={i}>
                  <Picture photo={p} index={i} />
                  <Input
                    aria-label="사진 설명"
                    value={p.caption}
                    onChange={(e) =>
                      set({
                        ...a,
                        photos: photos.map((x, j) =>
                          i === j ? { ...p, caption: e.target.value } : x,
                        ),
                      })
                    }
                  />
                  <Button
                    variant="plain"
                    onClick={() =>
                      set({ ...a, photos: photos.filter((_, j) => j !== i) })
                    }
                  >
                    사진 삭제
                  </Button>
                </div>
              ))}
              <label className="pf-upload">
                ＋ 사진 추가
                <input
                  type="file"
                  disabled={busy}
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void attach(f, true);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
            <div className="pf-between">
              <b>첨부파일 (선택)</b>
              {a.file && (
                <Button
                  variant="plain"
                  onClick={() => set({ ...a, file: undefined })}
                >
                  {a.file.name} ×
                </Button>
              )}
              <label className="pf-upload">
                파일 추가
                <input
                  type="file"
                  disabled={busy}
                  accept="application/pdf,image/png,image/jpeg,image/webp"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void attach(f, false);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
            <fieldset className="pf-award-field">
              <legend className="pf-between w-full">
                연결할 수상 내역 (선택)
                <small className="font-normal text-muted">복수 선택 가능</small>
              </legend>
              <details>
                <summary>
                  {firstAward
                    ? nameOf(firstAward) +
                      (ids.length > 1 ? " 외 " + (ids.length - 1) + "건" : "")
                    : "수상 내역 선택"}
                </summary>
                <SearchInput
                  aria-label="대회명 또는 상명 검색"
                  placeholder="대회명 또는 상명 검색"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
                <div className="pf-award-list">
                  {awards
                    .filter((x) => nameOf(x).includes(query.trim()))
                    .map((x) => (
                      <Checkbox
                        key={x.id}
                        checked={ids.includes(x.id)}
                        onChange={(v) =>
                          setIds(
                            v
                              ? [...ids, x.id]
                              : ids.filter((id) => id !== x.id),
                          )
                        }
                      >
                        <span className="pf-between">
                          {nameOf(x)}
                          <time>{x.date.replaceAll("-", ".")}</time>
                        </span>
                        {x.projectId &&
                          x.projectId !== a.id &&
                          " (기존 연결 변경)"}
                      </Checkbox>
                    ))}
                </div>
                <div className="pf-between">
                  <Button variant="quiet" onClick={() => setIds([])}>
                    선택 해제 ({ids.length}건)
                  </Button>
                  <Button
                    onClick={(e) =>
                      e.currentTarget
                        .closest("details")
                        ?.removeAttribute("open")
                    }
                  >
                    완료
                  </Button>
                </div>
              </details>
            </fieldset>
          </>
        ) : a.kind === "award" ? (
          <>
            {field("title", "대회명")}
            <div className="pf-pair">
              {field("prize", "상명 / 등급")}
              {field("date", "수상일", "date")}
            </div>
            <div className="pf-pair">
              {field("organizer", "주최 기관")}
              <label>
                수상 구분
                <select
                  required
                  value={a.team ?? ""}
                  onChange={(e) => set({ ...a, team: e.target.value })}
                >
                  <option value="" disabled>
                    선택해 주세요
                  </option>
                  <option value="개인">개인</option>
                  <option value="팀">팀</option>
                </select>
              </label>
            </div>
            <label>
              출품작 (선택)　
              <small>내 프로젝트에서 선택하거나 직접 입력할 수 있어요.</small>
              <Select
                aria-label="출품작 (선택)"
                value={a.projectId || (a.entry !== undefined ? "direct" : "")}
                onChange={(e) =>
                  set({
                    ...a,
                    projectId:
                      e.target.value === "direct" ? undefined : e.target.value,
                    entry: e.target.value === "direct" ? "" : undefined,
                  })
                }
              >
                <optgroup label="내 프로젝트">
                  {items
                    .filter((p) => p.kind === "project")
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title} · {termOf(p)}
                      </option>
                    ))}
                </optgroup>
                <option value="direct">직접 입력</option>
                <option value="">출품작 없음</option>
              </Select>
            </label>
            {a.entry !== undefined && (
              <>
                {field("entry", "출품작 이름")}
                <small>직접 입력한 이름은 수상 내역에만 표시됩니다.</small>
              </>
            )}
            {field("description", "수상 내용")}
          </>
        ) : (
          <>
            {field("title", "자격증명")}
            {field("organizer", "발급 기관")}
            <div className="pf-pair">
              {field("date", "취득일", "date")}
              {field(
                "expires",
                "유효 기간 (미입력 시 만료일 없음)",
                "date",
                false,
              )}
            </div>
            {field("number", "자격번호 (선택)", "text", false)}
            {field("link", "증빙 링크 (선택)", "url", false)}
          </>
        )}
        {(warning || error) && <p role="alert">{warning || error}</p>}
        <div className="pf-row justify-end">
          <Button variant="secondary" onClick={close}>
            취소
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? "파일 올리는 중…" : editing ? "변경 저장" : "추가하기"}
          </Button>
        </div>
      </form>
    </DialogFrame>
  );
}
