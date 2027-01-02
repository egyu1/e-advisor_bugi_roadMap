import {
  requirementProfile,
  requirements,
  previousCredits,
} from "@/mocks/graduation.mock";
import { roadmapResponse } from "@/mocks/roadmap.mock";
import { majors } from "@/mocks/academic.mock";
import {
  semesterCredits,
  courseById,
  type PreviewState,
} from "./prototype-data";

function graduationRequirements({
  major,
  admissionYear,
}: PreviewState["settings"]) {
  const majorId = majors.find((item) => item.name === major)?.id;
  const items =
    majorId === requirementProfile.majorId &&
    admissionYear === requirementProfile.admissionYear
      ? requirements
      : [];
  return { items, status: items.length ? "available" : "unknown" };
}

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
  const total = progress.find(
    (row) => row.category === "total" && row.trackId === null,
  );
  return {
    roadmapId: roadmapResponse.id,
    totalCredits: earned.total,
    requiredCredits: total?.requiredCredits ?? null,
    remainingCredits: total?.remaining ?? null,
    status: total ? "available" : "unknown",
    requirements: progress,
  };
}

// GET /api/roadmaps/[id]/result
export function mockResult(state: PreviewState) {
  const terms = state.semesters.map((s) => {
    const completed = s.courses.filter((c) => c.status === "completed");
    return {
      term: s.id,
      creditLimit: s.creditLimit,
      plannedCredits: semesterCredits(s),
      completedCredits: semesterCredits({ ...s, courses: completed }),
      plannedCourses: s.courses.length,
      completedCourses: completed.length,
      completedItems: completed.length,
    };
  });
  const total = terms.reduce(
    (acc, t) => ({
      plannedCredits: acc.plannedCredits + t.plannedCredits,
      completedCredits: acc.completedCredits + t.completedCredits,
    }),
    { plannedCredits: 0, completedCredits: 0 },
  );
  return { roadmapId: roadmapResponse.id, terms, total };
}
