// FE fixtures for /api/jobs, /api/me and /api/extracurriculars.
// origin/dev 6780890 supabase/seed/jobs.json
import jobs from "./jobs.json";
export const jobsResponse = { items: jobs };
export const majors = [
  { id: "ce", name: "컴퓨터공학", label: "컴퓨터공학부" },
  { id: "it", name: "IT응용시스템공학", label: "IT응용시스템공학" },
  { id: "is", name: "정보시스템공학", label: "정보시스템공학" },
];

export function majorLabel(name: string) {
  return majors.find((major) => major.name === name)?.label ?? name;
}

export const meResponse = {
  id: "7fbcf7f8-7023-4843-9f87-93b1c8436616",
  email: "student@example.com",
  profile: {
    name: "부기",
    majorId: "ce",
    admissionYear: 2026,
    trackIds: [],
    currentGrade: 2,
  },
};

export const extracurricularsResponse = {
  items: [
    {
      id: "web-training",
      title: "웹 서비스 개발 과정",
      kind: "training",
      period: null,
      link: "https://www.work24.go.kr/",
      source: "고용24",
    },
    {
      id: "engineer",
      title: "정보처리기사",
      kind: "certificate",
      period: null,
      link: "https://www.q-net.or.kr/",
      source: "Q-Net",
    },
    {
      id: "campus-dev",
      title: "교내 개발 프로젝트",
      kind: "campus",
      period: null,
      link: "https://www.hansung.ac.kr/",
      source: "교내 비교과",
    },
  ],
} as const;

export const activityTypes = {
  training: "직업훈련",
  certificate: "자격증",
  campus: "교내 활동",
};
export const activityExamples = {
  training: {
    sourceType: "직업훈련",
    description: "팀 프로젝트로 웹 서비스 API 개발 경험을 쌓습니다.",
    memo: "작은 REST API 만들어 보기",
  },
  certificate: {
    sourceType: "자격 정보",
    description: "응시 자격과 시행 일정을 확인합니다.",
    memo: "필기 시험 일정 확인하기",
  },
  campus: {
    sourceType: "활동",
    description: "직무에 필요한 협업 경험과 결과물을 기록합니다.",
    memo: "팀원 모집 일정 확인하기",
  },
};

export const terms = ["2027-1", "2027-2", "2028-1", "2028-2"];
export const admissionYears = ["2024", "2025", "2026", "2027"];
export const creditLimits = [15, 18, 21, 24];

// 관심사 문구와 추천 사유는 트랙 탐색용 목업입니다.
export const TRACK_OPTIONS = [
  {
    id: "web",
    name: "웹공학트랙",
    interest: "친구들과 글과 사진을 나누는 게시판을 만들고 싶어요",
    description:
      "여러 사람이 쓴 글과 사진을 저장하고 불러오는 과정에서\n웹 화면과 서버가 어떻게 연결되는지 배울 수 있어요.",
    keywords: [
      "웹",
      "사이트",
      "게시판",
      "서버",
      "홈페이지",
      "프론트",
      "백엔드",
      "글",
      "사진",
      "쇼핑몰",
    ],
    overview:
      "웹 화면과 서버를 연결하고 데이터를 저장하는 방법을 배울 수 있어요.",
  },
  {
    id: "data",
    name: "빅데이터트랙",
    showSenior: true,
    interest: "사람들이 어떤 노래를 좋아할지 맞혀 보고 싶어요",
    description:
      "음악 감상 기록에서 취향이 비슷한 사람을 찾고\n다음에 좋아할 노래를 예측하는 방법을 배울 수 있어요.",
    keywords: [
      "데이터",
      "분석",
      "예측",
      "야구",
      "기록",
      "통계",
      "인공지능",
      "ai",
      "추천",
      "노래",
      "음악",
      "머신러닝",
    ],
    overview:
      "데이터에서 패턴을 찾고 그 결과를 바탕으로 예측하는 방법을 배울 수 있어요.",
  },
  {
    id: "mobile",
    name: "모바일소프트웨어트랙",
    interest: "휴대폰으로 걸음 수를 세고 운동 기록을 남기고 싶어요",
    description:
      "스마트폰 센서로 걸음 수를 측정하고 운동 기록을\n보여 주는 앱을 만드는 방법을 배울 수 있어요.",
    keywords: [
      "앱",
      "모바일",
      "휴대폰",
      "스마트폰",
      "걸음",
      "운동",
      "안드로이드",
      "ios",
    ],
    overview:
      "스마트폰의 다양한 기능을 활용하는 모바일 앱 개발 방법을 배울 수 있어요.",
  },
  {
    id: "vr",
    name: "디지털콘텐츠·가상현실트랙",
    interest: "내가 만든 캐릭터를 직접 움직이는 게임을 만들고 싶어요",
    description:
      "캐릭터의 움직임을 만들고 키보드 입력에 반응하는\n게임 속 공간을 설계하는 방법을 배울 수 있어요.",
    keywords: [
      "게임",
      "가상현실",
      "vr",
      "3d",
      "그래픽",
      "콘텐츠",
      "캐릭터",
      "유니티",
    ],
    overview:
      "컴퓨터 그래픽과 상호작용을 활용한 게임과 가상현실 콘텐츠 제작을 배울 수 있어요.",
  },
];

export const interestExample =
  "야구 경기 기록을 보고 어느 팀이 이길지 예측해 보고 싶어요";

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
