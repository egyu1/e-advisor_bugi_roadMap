import { courseDetail } from "@/mocks/course.mock";
import { extracurricularsResponse } from "@/mocks/activity.mock";
import { jobsResponse } from "@/mocks/job.mock";
import { terms } from "@/mocks/academic.mock";

const jobId = "backend-developer";
const job = jobsResponse.items.find((j) => j.id === jobId)!;
const id = "15adab23-e5be-4e19-8ed1-bb6fcfce4af7";
const activity = extracurricularsResponse.items.find(
  (a) => a.kind === "training",
)!;
type Status = "planned" | "in_progress" | "done";
function semester(
  term: string,
  entries: [string, Status][],
  plan?: typeof activity,
) {
  const todo = (position: number) => ({
    id:
      "10000000-0000-4000-8000-" +
      (term.replace("-", "") + position).padStart(12, "0"),
    term,
    section: null,
    title: null,
    memo: null,
    position,
  });
  const courses = entries.map(([courseId, status], position) => {
    const { name, credits } = courseDetail(courseId);
    return {
      ...todo(position),
      type: "course" as const,
      courseId,
      status,
      course: { name, credits },
      activityId: null,
      activity: null,
    };
  });
  return {
    term,
    creditLimit: 18,
    memo: "",
    todos: plan
      ? [
          ...courses,
          {
            ...todo(courses.length),
            type: "extracurricular" as const,
            courseId: null,
            course: null,
            status: "planned" as const,
            activityId: plan.id,
            activity: { title: plan.title },
          },
        ]
      : courses,
  };
}
// GET /api/roadmaps/[id] 및 /visibility
export const roadmapResponse = {
  id,
  title: "나의 " + job.name + " 로드맵",
  jobId,
  visibility: "private" as const,
  updatedAt: "2027-03-02T00:00:00Z",
  terms: [
    semester(terms[0], [
      ["V020002", "done"],
      ["V020001", "done"],
      ["V020003", "in_progress"],
      ["V020005", "in_progress"],
      ["V020006", "in_progress"],
      ["V020004", "in_progress"],
    ]),
    semester(
      terms[1],
      [
        ["V020010", "planned"],
        ["V020007", "planned"],
        ["V020011", "planned"],
        ["V020008", "planned"],
      ],
      activity,
    ),
    semester(terms[2], [
      ["V020014", "planned"],
      ["V020013", "planned"],
      ["V020012", "planned"],
    ]),
  ],
};
export const visibilityResponse = {
  id,
  visibility: roadmapResponse.visibility,
  showIdentity: true,
  showCourses: true,
  showActivities: true,
  showTermNotes: false,
};
