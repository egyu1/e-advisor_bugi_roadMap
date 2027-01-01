"use client";

import { EmptyState } from "@/components/ui";
import { termLabel } from "../model/prototype-data";
import { usePrototype } from "../model/prototype-store";

export function ActivityPlans() {
  const { semesters } = usePrototype();
  const planned = semesters.filter((semester) => semester.activity);

  if (!planned.length)
    return <EmptyState>아직 계획에 담은 비교과 활동이 없어요.</EmptyState>;

  return (
    <div>
      {planned.map((semester) => (
        <div key={semester.id} className="advisor-list-item">
          <strong>{semester.activity}</strong>
          <p className="advisor-caption">{termLabel(semester.id)} · 계획</p>
        </div>
      ))}
    </div>
  );
}
