import { Suspense } from "react";
import { CourseSearch } from "@/features/roadmap/components/CourseSearch";

export default function RoadmapCoursesPage() {
  return (
    <Suspense
      fallback={
        <p className="p-8" role="status">
          화면을 불러오는 중입니다…
        </p>
      }
    >
      <CourseSearch />
    </Suspense>
  );
}
