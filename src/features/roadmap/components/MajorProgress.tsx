import { ProgressBar } from "@/components/ui";
import type { Progress } from "../model/graduation";

const LABELS: Record<string, string> = {
  major_required: "전공필수",
  major_elective: "전공선택",
  general: "교양",
  other: "일반선택",
};

export function MajorProgress({ progress }: { progress: Pick<Progress, "requirements"> }) {
  return (
    <>
      {progress.requirements.map((row) => {
        if (row.category === "total") return null;
        return (
          <ProgressBar
            key={row.requirementId}
            label={LABELS[row.category] ?? row.category}
            value={row.earned}
            max={row.requiredCredits}
          />
        );
      })}
    </>
  );
}
