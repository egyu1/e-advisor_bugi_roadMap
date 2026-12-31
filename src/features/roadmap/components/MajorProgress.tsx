import { ProgressBar } from "@/components/ui";
import type { mockProgress } from "../model/graduation";

export function MajorProgress({ progress }: { progress: ReturnType<typeof mockProgress> }) {
  return (
    <>
      {progress.requirements.map((row) => {
        if (row.category === "total") return null;
        return (
          <ProgressBar
            key={row.requirementId}
            label={row.category === "major_required" ? "전공필수" : "전공선택"}
            value={row.earned}
            max={row.requiredCredits}
          />
        );
      })}
    </>
  );
}
