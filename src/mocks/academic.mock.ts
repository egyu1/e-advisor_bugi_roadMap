export const majors = [
  { id: "ce", name: "컴퓨터공학", label: "컴퓨터공학부" },
  { id: "it", name: "IT응용시스템공학", label: "IT응용시스템공학" },
  { id: "is", name: "정보시스템공학", label: "정보시스템공학" },
];

export function majorLabel(name: string) {
  return majors.find((major) => major.name === name)?.label ?? name;
}

export const terms = ["2027-1", "2027-2", "2028-1", "2028-2"];
export const admissionYears = ["2024", "2025", "2026", "2027"];
export const creditLimits = [15, 18, 21, 24];
export const maxTerms = 40;
export const maxCreditLimit = 40;
