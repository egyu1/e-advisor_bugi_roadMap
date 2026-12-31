import { Suspense } from "react";
import { CourseSearch } from "@/features/roadmap/components/CourseSearch";
import { EntryLoading } from "@/components/layout/EntryShell";

export default function RoadmapCoursesPage() {
  return (
    <Suspense fallback={<EntryLoading variant="search" />}>
      <CourseSearch />
    </Suspense>
  );
}
