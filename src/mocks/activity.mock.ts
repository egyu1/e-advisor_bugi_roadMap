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
