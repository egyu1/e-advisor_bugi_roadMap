import type { Activity } from "./portfolio-mock";
import { getPortfolio } from "./portfolio-store";
export const nameOf = (a: Activity) =>
  [a.title, a.prize].filter(Boolean).join(" ");
export const termOf = (a: Activity) =>
  getPortfolio().terms.find((t) => t.id === a.term)?.label;
export const month = (date: string) => date.slice(0, 7).replace("-", ".");
export const entryName = (a: Activity, items: Activity[]) =>
  items.find((p) => p.id === a.projectId)?.title || a.entry;
export const linked = (p: Activity, items: Activity[]) =>
  items.filter((a) => a.kind === "award" && a.projectId === p.id);
export function webUrl(value?: string) {
  try {
    const u = new URL(value || "");
    return ["https:", "http:"].includes(u.protocol) ? u.href : undefined;
  } catch {
    return undefined;
  }
}
export function saveActivity(
  items: Activity[],
  a: Activity,
  awardIds: string[],
) {
  const updated = items.some((x) => x.id === a.id)
    ? items.map((x) => (x.id === a.id ? a : x))
    : [...items, a];
  if (a.kind !== "project") return updated;
  return updated.map((x) => {
    if (x.kind !== "award") return x;
    if (awardIds.includes(x.id))
      return { ...x, projectId: a.id, entry: undefined };
    return x.projectId === a.id ? { ...x, projectId: undefined } : x;
  });
}
export function removeActivity(items: Activity[], id: string) {
  return items
    .filter((a) => a.id !== id)
    .map((a) => (a.projectId === id ? { ...a, projectId: undefined } : a));
}
export function readFile(file: File) {
  return new Promise<string>((resolve, reject) => {
    if (file.size > 4 * 1024 * 1024)
      return reject(new Error("파일당 4MB까지 추가할 수 있습니다."));
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("파일을 읽을 수 없습니다."));
    reader.readAsDataURL(file);
  });
}
