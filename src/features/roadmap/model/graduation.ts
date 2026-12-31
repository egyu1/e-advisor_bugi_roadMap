import { majors } from "./mock-data";
import { courseById, type PreviewState } from "./prototype-data";

// GET /api/graduation-requirements?major=ce&admissionYear=2026
const requirements = ([
  { id: "total", category: "total", requiredCredits: 130 },
  { id: "required", category: "major_required", requiredCredits: 24 },
  { id: "elective", category: "major_elective", requiredCredits: 45 },
] as const).map((row) => ({ ...row, trackId: null, sourceUrl: null }));

function graduationRequirements({ major, admissionYear }: PreviewState["settings"]) {
  const majorId = majors.find((item) => item.name === major)?.id;
  const items = majorId === "cse" && admissionYear === "2026" ? requirements : [];
  return { items, status: items.length ? "available" : "unknown" };
}

// Credits earned before the sample plan, excluding courses in the planner.
const previousCredits = { total: 28, required: 3, elective: 6 };

export function mockProgress(state: PreviewState) {
  const earned = { ...previousCredits };
  const completed = new Set<string>();
  for (const semester of state.semesters) {
    for (const { courseId, status } of semester.courses) {
      if (status !== "completed" || completed.has(courseId)) continue;
      completed.add(courseId);
      const course = courseById(courseId);
      earned.total += course.credits;
      if (course.category === "전필") earned.required += course.credits;
      if (course.category === "전선") earned.elective += course.credits;
    }
  }

  const { items } = graduationRequirements(state.settings);
  const progress = items.map(({ id, ...row }) => {
    const credits = earned[id];
    return {
      ...row,
      requirementId: id,
      earned: credits,
      remaining: Math.max(0, row.requiredCredits - credits),
      satisfied: credits >= row.requiredCredits,
    };
  });
  const total = progress.find((row) => row.category === "total" && row.trackId === null);
  return {
    roadmapId: "preview",
    totalCredits: earned.total,
    requiredCredits: total?.requiredCredits ?? null,
    remainingCredits: total?.remaining ?? null,
    status: total ? "available" : "unknown",
    requirements: progress,
  };
}
