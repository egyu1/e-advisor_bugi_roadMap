import {
  INITIAL_STATE,
  courseById,
  nextTerm,
  termLabel,
  COURSES,
} from "@/features/roadmap/model/prototype-data";
import { mockProgress } from "@/features/roadmap/model/graduation";
import { meResponse } from "@/features/roadmap/model/mock-data";
const { semesters, settings } = INITIAL_STATE;
const [first, second] = semesters;
function courseLabel(id: string) {
  const course = courseById(id);
  const category = { 전필: "전공필수", 전선: "전공선택", 교양: "교양" }[
    course.category
  ];
  return course.name + " · " + category + " · " + course.credits + "학점";
}
export const preview = {
  invalidEmail: meResponse.email.split("@")[0] + "@",
  progress: mockProgress(INITIAL_STATE),
  term: second.id,
  summary: termLabel(second.id),
  firstTerm: termLabel(first.id),
  next: termLabel(nextTerm(semesters.at(-1)!.id)),
  limit: settings.creditLimit,
  course: courseLabel(first.courses[0].courseId),
  move: courseLabel(second.courses[0].courseId),
  duplicate:
    COURSES.find((c) => c.recommended)?.name ??
    courseById(second.courses[0].courseId).name,
};
