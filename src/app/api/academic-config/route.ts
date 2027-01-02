// GET /api/academic-config  학교 공통 학사 기준(요청서 1절 "학사 정보"). 로그인 없이 열람할 수 있다.
// 응답: { schoolName, currentTerm, nextTerm, selectableTerms, admissionYears, creditLimit: { min, max, default }, maxTerms,
//         gradeRule, majors: [{ id, name, departmentName }] }
//   - currentTerm: 오늘(한국 시간) 기준 학기. 1~2월은 전년도 2학기, 3~8월은 1학기, 9~12월은 2학기로 본다(방학 포함).
//   - selectableTerms: 로드맵에 고를 수 있는 학기(올해 기준 6년 전 ~ 6년 뒤)
//   - admissionYears: 졸업요건 자료가 있는 입학 연도(이 범위 밖이면 졸업요건 status 가 unknown)
//   - gradeRule: 학년 계산 기준. 휴학·복학으로 입학 연도와 학년이 맞지 않으면 currentGrade(현재 학년)를 저장해 보정한다.
import { MAJORS } from "@/lib/majors";
import { currentAcademicYear } from "@/lib/terms";

const SCHOOL_NAME = "한성대학교";
// 졸업요건 자료(graduation_requirements)가 있는 입학 연도
const REQUIREMENT_YEARS = { from: 2017, to: 2026 };

function termToday(now = new Date()) {
  const month = Number(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", month: "2-digit" }).format(now));
  const year = currentAcademicYear(now);
  return month >= 3 && month <= 8 ? `${year}-1` : `${year}-2`;
}

export function GET() {
  const currentTerm = termToday();
  const [year, semester] = currentTerm.split("-").map(Number);
  const nextTerm = semester === 1 ? `${year}-2` : `${year + 1}-1`;
  const selectableTerms: string[] = [];
  for (let y = year - 6; y <= year + 6; y++) selectableTerms.push(`${y}-1`, `${y}-2`);
  const admissionYears: number[] = [];
  for (let y = REQUIREMENT_YEARS.from; y <= REQUIREMENT_YEARS.to; y++) admissionYears.push(y);
  return Response.json({
    schoolName: SCHOOL_NAME,
    currentTerm,
    nextTerm,
    selectableTerms,
    admissionYears,
    creditLimit: { min: 0, max: 40, default: 18 },
    maxTerms: 40,
    gradeRule: "currentGrade(현재 학년)가 있으면 올해 학년으로 보고 학년도마다 1씩 더하며, 없으면 입학 연도로 계산한다(1~4학년, 1~2월은 전년도).",
    majors: MAJORS,
  });
}
