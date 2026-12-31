export const BUGI_LOADING_VARIANTS = {
  search: {
    label: "과목 찾기",
    title: "나에게 맞는 과목을 찾고 있어요",
    description: "검색 결과를 불러오는 동안 잠시 기다려 주세요.",
    image: "/images/loading/search.png",
  },
  journey: {
    label: "진로 탐색",
    title: "다음 걸음을 준비하고 있어요",
    description: "부기가 지도를 살펴보며 다음 화면을 준비해요.",
    image: "/images/loading/journey.png",
  },
  read: {
    label: "강의계획서 읽기",
    title: "강의계획서를 살펴보고 있어요",
    description: "수업 내용을 확인하는 동안 잠시 기다려 주세요.",
    image: "/images/loading/read.png",
  },
  connect: {
    label: "커리큘럼 연결",
    title: "커리큘럼을 준비하고 있어요",
    description: "부기가 과목 사이의 연결을 차근차근 살펴봐요.",
    image: "/images/loading/connect.png",
  },
  match: {
    label: "맞춤 추천",
    title: "나에게 맞는 조합을 찾고 있어요",
    description: "관심 분야와 과목을 함께 살펴보는 중이에요.",
    image: "/images/loading/match.png",
  },
} as const;

export type BugiLoadingVariant = keyof typeof BUGI_LOADING_VARIANTS;

export function isBugiLoadingVariant(
  value: string | null,
): value is BugiLoadingVariant {
  return value !== null && Object.hasOwn(BUGI_LOADING_VARIANTS, value);
}
