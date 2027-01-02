// FE fixtures for /api/jobs, /api/me and /api/extracurriculars.
export const jobsResponse = {
  items: [
    {
      id: "backend",
      name: "백엔드 개발자",
      description: "회원가입과 주문에 필요한 서버와 데이터베이스를 만들어요.",
      skills: ["API", "데이터베이스"],
    },
    {
      id: "frontend",
      name: "프론트엔드 개발자",
      description: "웹사이트에서 사용자가 보고 조작하는 화면을 만들어요.",
      skills: ["HTML", "CSS", "JavaScript"],
    },
    {
      id: "mobile",
      name: "모바일 앱 개발자",
      description: "위치와 카메라 같은 휴대폰 기능을 활용해 앱을 만들어요.",
      skills: ["Android", "iOS"],
    },
    {
      id: "data",
      name: "데이터 분석가",
      description: "이용 기록을 분석해 사용자가 서비스를 떠나는 이유를 찾아요.",
      skills: ["SQL", "Python"],
    },
    {
      id: "game",
      name: "게임 개발자",
      description: "캐릭터의 움직임과 게임 규칙을 코드로 구현해요.",
      skills: ["Unity", "C#"],
    },
    {
      id: "game-client",
      name: "게임 클라이언트 개발자",
      description: "사용자의 조작과 게임 화면 속 캐릭터의 움직임을 연결해요.",
      skills: ["C", "C++", "Unity"],
    },
    {
      id: "animator",
      name: "게임 애니메이터",
      description: "캐릭터의 동작과 표정을 만들고 게임 속 상황에 맞춰 연결해요.",
      skills: ["리깅", "3D 애니메이션"],
    },
    {
      id: "planner",
      name: "게임 기획자",
      description: "게임의 규칙과 콘텐츠를 설계하고 플레이 경험을 조율해요.",
      skills: ["시스템 기획", "레벨 디자인"],
    },
  ],
};

export const majors = [
  { id: "ce", name: "컴퓨터공학", label: "컴퓨터공학부" },
  { id: "it", name: "IT응용시스템공학", label: "IT응용시스템공학" },
  { id: "is", name: "정보시스템공학", label: "정보시스템공학" },
];

export function majorLabel(name: string) {
  return majors.find((major) => major.name === name)?.label ?? name;
}

export const meResponse = {
  id: "preview-student",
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
    {id:"web-training",title:"웹 서비스 개발 과정",kind:"training",period:null,link:"https://www.work24.go.kr/",source:"고용24"},
    {id:"engineer",title:"정보처리기사",kind:"certificate",period:null,link:"https://www.q-net.or.kr/",source:"Q-Net"},
    {id:"campus-dev",title:"교내 개발 프로젝트",kind:"campus",period:null,link:"https://www.hansung.ac.kr/",source:"교내 비교과"},
  ],
} as const;

export const activityTypes = {training:"직업훈련",certificate:"자격증",campus:"교내 활동"};
export const activityExamples = {
  training: {sourceType:"직업훈련",description:"팀 프로젝트로 웹 서비스 API 개발 경험을 쌓습니다.",memo:"작은 REST API 만들어 보기"},
  certificate: {sourceType:"자격 정보",description:"응시 자격과 시행 일정을 확인합니다.",memo:"필기 시험 일정 확인하기"},
  campus: {sourceType:"활동",description:"직무에 필요한 협업 경험과 결과물을 기록합니다.",memo:"팀원 모집 일정 확인하기"},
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

export function recommendTrack(interest: string) {
  const query = interest.toLowerCase().replace(/\s/g, "");
  const [best] = TRACK_OPTIONS.map((track) => ({
    track,
    score: track.keywords.filter((word) => query.includes(word)).length,
  })).sort((a, b) => b.score - a.score);
  if (!best.score) return null;
  const { track } = best;
  const description =
    track.id === "data" && query.includes("야구")
      ? "경기 기록에서 승패와 관련된 패턴을 찾고\n다음 경기의 결과를 예측하는 방법을 배울 수 있어요."
      : track.overview;
  return { ...track, interest, description };
}
