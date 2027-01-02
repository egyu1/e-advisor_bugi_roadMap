// 상태 미리보기(/status-preview) 전용 예시 문구. 실제 자료가 아니다.
import {
  SAMPLE_STATE as INITIAL_STATE,
  sampleCourseById as courseById,
  nextTerm,
  termLabel,
  SAMPLE_COURSES as COURSES,
  CATEGORY_LABELS,
} from "../roadmap/model/prototype-data";
import { mockProgress } from "../roadmap/model/graduation";
import { meResponse } from "../roadmap/model/mock-data";
const { semesters, settings } = INITIAL_STATE;
const [first, second] = semesters;
function courseLabel(id: string) {
  const course = courseById(id);
  const category = CATEGORY_LABELS[course.category];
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
