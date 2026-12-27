/**
 * 조건부 Tailwind CSS 클래스 문자열을 결합합니다.
 */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}
