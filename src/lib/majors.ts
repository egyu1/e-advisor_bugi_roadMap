// 전공 코드표. 지금 서비스 대상은 컴퓨터공학부 하나다(profiles.major_id, graduation_requirements.major_id 와 같은 코드).
// 단과대학 등 상위 소속 이름은 확인 필요라 넣지 않았다.
export const MAJORS = [{ id: "cse", name: "컴퓨터공학부" }] as const;

export type MajorId = (typeof MAJORS)[number]["id"];

export function findMajor(id: string) {
  return MAJORS.find((m) => m.id === id) ?? null;
}
