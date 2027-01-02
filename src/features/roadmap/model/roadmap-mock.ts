import { courseDetail } from "./course-mock";
import { extracurricularsResponse, jobsResponse, terms } from "./mock-data";

export const maxTerms = 40;
export const maxCreditLimit = 40;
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
      ["DS", "done"],
      ["OOP", "done"],
      ["DL", "in_progress"],
      ["WR", "in_progress"],
      ["ENG", "in_progress"],
      ["SOC", "in_progress"],
    ]),
    semester(
      terms[1],
      [
        ["ALG", "planned"],
        ["DB", "planned"],
        ["LIN", "planned"],
        ["JAVA", "planned"],
      ],
      activity,
    ),
    semester(terms[2], [
      ["OS", "planned"],
      ["SE", "planned"],
      ["CLOUD", "planned"],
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
