// FE fixtures for /api/jobs, /api/me and /api/extracurriculars.
export const jobsResponse = {
  items: [
    {
      id: "backend",
      name: "백엔드 개발자",
      description: "웹 서비스의 API, 서버, 데이터베이스를 개발합니다.",
      skills: ["API", "데이터베이스"],
    },
    {
      id: "frontend",
      name: "프론트엔드 개발자",
      description: "사용자가 만나는 웹 화면과 인터랙션을 개발합니다.",
      skills: ["HTML", "CSS", "JavaScript"],
    },
    {
      id: "data",
      name: "데이터 분석가",
      description: "데이터를 분석하고 서비스에 필요한 인사이트를 찾습니다.",
      skills: ["SQL", "Python"],
    },
  ],
};

export const majors = [
  { id: "cse", name: "컴퓨터공학", label: "컴퓨터공학부" },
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
    majorId: "cse",
    admissionYear: 2026,
    trackIds: [],
    currentGrade: 2,
  },
};

export const extracurricularsResponse = {
  items: [
    { id: "web-training", title: "웹 서비스 개발 과정", kind: "training", period: null, link: null, source: null },
  ],
};

export const terms = ["2027-1", "2027-2", "2028-1", "2028-2"];
// 졸업요건 자료는 2017~2026학번 일반 신입학 기준. 2027학번 기준은 아직 없음(확인 필요).
export const admissionYears = ["2019", "2020", "2021", "2022", "2023", "2024", "2025", "2026", "2027"];
export const creditLimits = [15, 18, 21, 24];

// Track names follow Hansung University's Computer Engineering track list.
// These are static introductions; free-text recommendations will use an API later.
export const TRACK_OPTIONS = [
  {
    id: "web",
    hasRelatedJobs: true,
    name: "웹공학트랙",
    interest: "웹 서비스와 서버 만들기",
    description:
      "웹사이트와 웹 서비스의 구조, 서버 개발에 관심이 있나요?\n웹프로그래밍과 데이터베이스를 다루는 웹공학트랙을 살펴보세요.",
  },
  {
    id: "data",
    name: "빅데이터트랙",
    interest: "데이터에서 규칙 찾기",
    description:
      "데이터를 분석하고 의미 있는 패턴을 찾는 일이 궁금한가요?\n데이터 처리와 분석을 다루는 빅데이터트랙을 살펴보세요.",
  },
  {
    id: "mobile",
    name: "모바일소프트웨어트랙",
    interest: "스마트폰 앱과 소프트웨어 만들기",
    description:
      "일상에서 사용하는 앱을 직접 만들어 보고 싶나요?\n모바일 환경의 앱과 소프트웨어 개발을 다루는 모바일소프트웨어트랙을 살펴보세요.",
  },
  {
    id: "vr",
    name: "디지털콘텐츠·가상현실트랙",
    interest: "게임과 가상현실 콘텐츠 만들기",
    description:
      "게임이나 가상현실 속 새로운 경험을 만들어 보고 싶나요?\n컴퓨터 그래픽과 디지털 콘텐츠를 다루는 디지털콘텐츠·가상현실트랙을 살펴보세요.",
  },
] as const;
