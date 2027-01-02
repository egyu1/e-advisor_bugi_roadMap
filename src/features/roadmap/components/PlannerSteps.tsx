import { offeringStatus } from "@/lib/terms";
import { EntryShell } from "@/components/layout/EntryShell";
import { Button } from "@/components/ui";
import {
  CATEGORY_LABELS,
  courseById,
  termLabel,
  semesterCredits,
  type PreviewSemester,
} from "../model/prototype-data";

export type PlannerStep =
  | { kind: "add" | "added" | "pick" | "saved" }
  | {
      kind: "move";
      from: string;
      courseId: string;
      issue?: { title: string; description: string; section: string };
    }
  | { kind: "moved"; title: string; description: string };

export function PlannerSteps({
  step,
  semesters,
  next,
  limit,
  change,
  add,
  move,
  save,
}: {
  step: PlannerStep;
  semesters: PreviewSemester[];
  next: string;
  limit: number;
  change: (step: PlannerStep | null) => void;
  add: () => void | Promise<void>;
  move: (from: string, id: string, to: string) => void | Promise<void>;
  save: () => void;
}) {
  const close = () => change(null);
  const cancel = (
    <Button variant="secondary" onClick={close}>
      취소
    </Button>
  );
  const movable = semesters.flatMap((semester) =>
    semester.courses.map((c) => ({
      from: semester.id,
      course: courseById(c.courseId),
    })),
  );
  switch (step.kind) {
    case "add":
      return (
        <EntryShell
          section="학기 추가"
          title="다음 학기를 추가할까요?"
          description={`${termLabel(next)}  ·  학점 상한 ${limit}학점\n빈 학기가 계획 맨 아래에 추가돼요.`}
        >
          <Button onClick={add}>학기 추가</Button>
          {cancel}
        </EntryShell>
      );
    case "added":
      return (
        <EntryShell
          section="추가 완료"
          title={termLabel(semesters.at(-1)!.id)}
          description={`0 / ${limit}학점   ·   아직 담은 과목이 없어요.`}
        >
          {movable.length > 0 && (
            <Button onClick={() => change({ kind: "pick" })}>
              과목 이동하기
            </Button>
          )}
          <Button variant="secondary" onClick={close}>
            기존 학기 보기
          </Button>
        </EntryShell>
      );
    case "pick":
      return (
        <EntryShell
          section="과목 이동"
          title="옮길 과목을 선택하세요"
          description="학기별 계획에 담은 과목입니다."
          compact
        >
          {movable.map(({ from, course }) => (
            <Button
              variant="secondary"
              key={from + course.id}
              onClick={() =>
                change({ kind: "move", from, courseId: course.id })
              }
            >
              {termLabel(from)} · {course.name}
            </Button>
          ))}
          {cancel}
        </EntryShell>
      );
    case "move": {
      const course = courseById(step.courseId);
      if (step.issue)
        return (
          <EntryShell {...step.issue}>
            <Button onClick={() => change({ ...step, issue: undefined })}>
              다른 학기 선택
            </Button>
          </EntryShell>
        );
      const targets = semesters.filter((s) => s.id !== step.from);
      return (
        <EntryShell
          section="과목 이동"
          title="어느 학기로 옮길까요?"
          description={
            <>
              <strong className="move-course">
                {course.name} · {course.category} {course.credits}학점
              </strong>
              현재 학기　{termLabel(step.from)}
            </>
          }
        >
          <div className="move-options">
            <h2>옮길 학기 선택</h2>
            {targets.length === 0 && <p>다른 학기를 먼저 추가해 주세요.</p>}
            {targets.map((s) => {
              const before = semesterCredits(s);
              const after = before + course.credits;
              const offering = offeringStatus(course.offerings, s.id);
              const reason =
                course.offerings.length > 0 && offering === "none"
                  ? "미개설"
                  : after > s.creditLimit
                    ? after - s.creditLimit + "학점 초과"
                    : "";
              return (
                <Button
                  variant="plain"
                  key={s.id}
                  disabled={!!reason}
                  onClick={() => move(step.from, course.id, s.id)}
                >
                  <span>
                    <strong>{termLabel(s.id)}</strong>
                    <small>
                      현재 {before}학점 → 이동 후 {after}학점
                    </small>
                    <small>
                      상한 {s.creditLimit}학점
                      {offering === "expected" && " · 개설 예상"}
                    </small>
                  </span>
                  <b>{reason || "이동하기 →"}</b>
                </Button>
              );
            })}
          </div>
          {cancel}
        </EntryShell>
      );
    }
    case "moved":
      return (
        <EntryShell
          section="이동 완료"
          title={step.title}
          description={step.description}
        >
          <Button onClick={save}>계획 저장</Button>
          <Button variant="secondary" onClick={close}>
            다시 편집
          </Button>
        </EntryShell>
      );
    case "saved":
      return (
        <EntryShell
          section="저장 완료"
          title="내 계획을 저장했어요"
          description="변경한 학기와 과목을 반영했어요."
        >
          <Button onClick={close}>학기별 계획 보기</Button>
        </EntryShell>
      );
  }
}
export function particle(title: string) {
  const last = title.charCodeAt(title.length - 1);
  return last >= 0xac00 && last <= 0xd7a3 && (last - 0xac00) % 28 !== 0
    ? "을"
    : "를";
}
