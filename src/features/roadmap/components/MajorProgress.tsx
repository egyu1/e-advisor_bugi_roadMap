import { ProgressBar } from "@/components/ui";
import { TRACK_OPTIONS } from "@/features/roadmap/model/mock-data";
import { CATEGORY_LABELS, type Progress } from "@/lib/client/data";

const trackName = (id: string) => TRACK_OPTIONS.find((t) => t.id === id)?.name ?? id;

export function MajorProgress({ progress }: { progress: Progress }) {
  if (!progress.requirements.length) {
    return (
      <p className="advisor-caption">
        이 전공·입학년도의 졸업요건 자료가 아직 등록되지 않아 이수구분별 달성률은 표시하지 않습니다.
      </p>
    );
  }
  return (
    <>
      {progress.requirements.map((row) => {
        if (row.category === "total" && row.trackId === null) return null;
        return (
          <ProgressBar
            key={row.requirementId}
            label={`${CATEGORY_LABELS[row.category] ?? row.category}${row.trackId ? ` · ${trackName(row.trackId)}` : ""}`}
            value={Number(row.earned)}
            max={Number(row.requiredCredits)}
          />
        );
      })}
      {!progress.requirements.some((row) => row.trackId) && (
        <p className="advisor-caption">
          내 정보에서 트랙 2개를 저장하면 트랙별 전공필수(각 15학점) 달성률도 보여 드립니다.
        </p>
      )}
      <p className="advisor-caption">
        학점 외에도 졸업하려면 확인할 것이 있어요: 두 트랙 각 39학점, 평점 2.0 이상, 비교과 800점, 캡스톤 작품 출품, 2028년
        2월 졸업자부터 산학협력 프로젝트. 편입·유학생 등은 별도 심사이니 학부 공지를 확인해 주세요.
      </p>
    </>
  );
}
