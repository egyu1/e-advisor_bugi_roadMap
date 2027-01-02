import { TRACK_OPTIONS } from "@/mocks/track.mock";

// POST /api/tracks/recommend
export function recommendTrack({ interest }: { interest: string }) {
  const preset = TRACK_OPTIONS.find((option) => option.interest === interest);
  if (preset)
    return {
      recommendations: [
        { trackId: preset.id, name: preset.name, reason: preset.description },
      ],
    };
  const query = interest.toLowerCase().replace(/\s/g, "");
  const [best] = TRACK_OPTIONS.map((track) => ({
    track,
    score: track.keywords.filter((word) => query.includes(word)).length,
  })).sort((a, b) => b.score - a.score);
  if (!best.score) return { recommendations: [] };
  const { track } = best;
  const description =
    track.id === "data" && query.includes("야구")
      ? "경기 기록에서 승패와 관련된 패턴을 찾고\n다음 경기의 결과를 예측하는 방법을 배울 수 있어요."
      : track.overview;
  return {
    recommendations: [
      { trackId: track.id, name: track.name, reason: description },
    ],
  };
}
