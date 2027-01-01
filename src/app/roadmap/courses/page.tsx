import { Suspense } from "react";
import { CourseSearch } from "@/features/roadmap/components/CourseSearch";
import { EntryLoading } from "@/components/layout/EntryShell";

export default function RoadmapCoursesPage() {
  return (
    <Suspense fallback={<EntryLoading title="과목을 불러오는 중입니다…" />}>
      <CourseSearch />
    </Suspense>
  );
}
