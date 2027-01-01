"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AdvisorShell } from "@/components/layout/AdvisorShell";
import {
  Button,
  Card,
  Checkbox,
  EmptyState,
  Field,
  Notice,
} from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import { usePrototype } from "@/features/roadmap/model/prototype-store";
import { courseById } from "@/features/roadmap/model/prototype-data";
import {
  portfolioError,
  safeProjectUrl,
  savePortfolio,
  updatePortfolio,
  usePortfolio,
} from "../model/portfolio-store";

export function PortfolioEditor() {
  const router = useRouter();
  const roadmap = usePrototype();
  const draft = usePortfolio();
  const completed = roadmap.semesters
    .flatMap((s) => s.courses)
    .filter((course) => course.status === "completed");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [projectTitle, setProjectTitle] = useState("");
  const [projectDescription, setProjectDescription] = useState("");
  const [projectLink, setProjectLink] = useState("");
  function preview(career = false) {
    const invalid = portfolioError(draft);
    if (invalid) {
      setError(invalid);
      return;
    }
    if (career) updatePortfolio((current) => ({ ...current, mode: "career" }));
    router.push(ROUTES.PORTFOLIO_PREVIEW);
  }
  function save() {
    const invalid = portfolioError(draft);
    if (invalid) {
      setError(invalid);
      return;
    }
    if (!savePortfolio()) {
      setError("초안을 브라우저에 저장하지 못했습니다. 다시 시도해 주세요.");
      return;
    }
    setError("");
    setMessage("포트폴리오 초안을 이 브라우저에 저장했습니다.");
  }
  function addProject(event: FormEvent) {
    event.preventDefault();
    if (!projectTitle.trim()) return;
    if (safeProjectUrl(projectLink) === null) {
      setError(
        "추가할 결과물 링크를 확인해 주세요. http:// 또는 https:// 주소를 입력해 주세요.",
      );
      return;
    }
    if (draft.projects.length >= 20) {
      setError(
        "미리보기에서는 프로젝트·활동을 최대 20개까지 추가할 수 있습니다.",
      );
      return;
    }
    updatePortfolio((current) => ({
      ...current,
      projects: [
        ...current.projects,
        {
          // Draft identifiers also work in local HTTP previews without randomUUID.
          id:
            globalThis.crypto?.randomUUID?.() ??
            `project-${Date.now()}-${Math.random().toString(36).slice(2)}`,
          title: projectTitle.trim(),
          description: projectDescription.trim(),
          link: projectLink.trim(),
          selected: true,
        },
      ],
    }));
    setAdding(false);
    setProjectTitle("");
    setProjectDescription("");
    setProjectLink("");
    setError("");
  }
  return (
    <AdvisorShell
      title="내 포트폴리오"
      description="대표 로드맵과 완료한 과목·활동을 골라 포트폴리오에 담습니다."
      season="fall"
      pose={16}
      activeHref={ROUTES.PORTFOLIO}
      actions={<Button onClick={() => preview()}>미리보기</Button>}
    >
      {error ? (
        <Notice error>{error}</Notice>
      ) : (
        message && <Notice>{message}</Notice>
      )}
      <div className="advisor-grid portfolio-editor-grid">
        <Card title="포트폴리오 기본 정보">
          <Field label="제목" htmlFor="portfolio-title">
            <input
              id="portfolio-title"
              className="advisor-input"
              maxLength={100}
              value={draft.title}
              onChange={(e) =>
                updatePortfolio((current) => ({
                  ...current,
                  title: e.target.value,
                }))
              }
            />
          </Field>
          <Field label="대표 로드맵" htmlFor="portfolio-roadmap">
            <input
              id="portfolio-roadmap"
              className="advisor-input"
              value={roadmap.title}
              readOnly
            />
          </Field>
          <Field label="소개" htmlFor="portfolio-introduction">
            <input
              id="portfolio-introduction"
              className="advisor-input"
              maxLength={500}
              value={draft.introduction}
              onChange={(e) =>
                updatePortfolio((current) => ({
                  ...current,
                  introduction: e.target.value,
                }))
              }
            />
          </Field>
          <hr className="advisor-divider" />
          <h2 className="advisor-card-title">활용 방식</h2>
          <div
            className="advisor-row"
            role="group"
            aria-label="포트폴리오 활용 방식"
          >
            <button
              className={`advisor-tab advisor-tab-soft ${draft.mode === "counseling" ? "is-active" : ""}`}
              onClick={() =>
                updatePortfolio((current) => ({
                  ...current,
                  mode: "counseling",
                }))
              }
              aria-pressed={draft.mode === "counseling"}
            >
              상담용
            </button>
            <button
              className={`advisor-tab advisor-tab-soft ${draft.mode === "career" ? "is-active" : ""}`}
              onClick={() => preview(true)}
              aria-pressed={draft.mode === "career"}
            >
              취업용
            </button>
          </div>
          <p className="advisor-caption">
            상담용에는 계획과 다음 목표를, 취업용에는 완료한 경험과 결과물을
            우선 표시합니다.
          </p>
          <div>
            <Button variant="secondary" onClick={save}>
              초안 저장
            </Button>
          </div>
        </Card>
        <Card title="포트폴리오에 넣을 기록">
          <h3 className="advisor-strong">로드맵·이수 내역</h3>
          <Checkbox
            checked={draft.includePlan}
            onChange={(value) =>
              updatePortfolio((current) => ({ ...current, includePlan: value }))
            }
          >
            대표 로드맵 요약과 다음 학기 계획
          </Checkbox>
          {completed.map((entry) => (
            <Checkbox
              key={entry.courseId}
              checked={draft.selectedCourseIds.includes(entry.courseId)}
              onChange={(checked) =>
                updatePortfolio((current) => ({
                  ...current,
                  selectedCourseIds: checked
                    ? [
                        ...new Set([
                          ...current.selectedCourseIds,
                          entry.courseId,
                        ]),
                      ]
                    : current.selectedCourseIds.filter(
                        (id) => id !== entry.courseId,
                      ),
                }))
              }
            >
              <span className="advisor-success-text">
                {courseById(entry.courseId).name} · 이수 완료
              </span>
            </Checkbox>
          ))}
          {!completed.length && (
            <EmptyState>
              이수 완료한 과목이 없습니다. 이수 현황에서 완료 상태를 등록해
              주세요.
            </EmptyState>
          )}
          <hr className="advisor-divider" />
          <h3 className="advisor-strong">활동과 결과물</h3>
          {draft.projects.map((project, index) => (
            <div className="advisor-stack advisor-stack-tight" key={project.id}>
              <Checkbox
                checked={project.selected}
                onChange={(selected) =>
                  updatePortfolio((current) => ({
                    ...current,
                    projects: current.projects.map((p) =>
                      p.id === project.id ? { ...p, selected } : p,
                    ),
                  }))
                }
              >
                {project.title}
              </Checkbox>
              <Field
                label={
                  index === 0 ? "결과물 링크" : `${project.title} 결과물 링크`
                }
                htmlFor={`portfolio-link-${project.id}`}
              >
                <input
                  id={`portfolio-link-${project.id}`}
                  className="advisor-input"
                  type="url"
                  placeholder="저장소 또는 시연 링크 입력"
                  maxLength={2000}
                  value={project.link}
                  onChange={(e) =>
                    updatePortfolio((current) => ({
                      ...current,
                      projects: current.projects.map((p) =>
                        p.id === project.id
                          ? { ...p, link: e.target.value }
                          : p,
                      ),
                    }))
                  }
                />
              </Field>
            </div>
          ))}
          {!adding ? (
            <div>
              <Button variant="secondary" onClick={() => setAdding(true)}>
                + 프로젝트 또는 활동 직접 추가
              </Button>
            </div>
          ) : (
            <form
              className="advisor-inset advisor-stack advisor-stack-tight"
              onSubmit={addProject}
            >
              <Field label="프로젝트·활동 이름" htmlFor="new-project-title">
                <input
                  id="new-project-title"
                  className="advisor-input"
                  required
                  maxLength={100}
                  value={projectTitle}
                  onChange={(e) => setProjectTitle(e.target.value)}
                />
              </Field>
              <Field label="설명" htmlFor="new-project-description">
                <textarea
                  id="new-project-description"
                  className="advisor-input"
                  maxLength={500}
                  rows={2}
                  value={projectDescription}
                  onChange={(e) => setProjectDescription(e.target.value)}
                />
              </Field>
              <Field label="결과물 링크" htmlFor="new-project-link">
                <input
                  id="new-project-link"
                  className="advisor-input"
                  type="url"
                  maxLength={2000}
                  placeholder="https://"
                  value={projectLink}
                  onChange={(e) => setProjectLink(e.target.value)}
                />
              </Field>
              <div className="advisor-row">
                <Button type="submit">추가</Button>
                <Button variant="secondary" onClick={() => setAdding(false)}>
                  취소
                </Button>
              </div>
            </form>
          )}
        </Card>
      </div>
    </AdvisorShell>
  );
}
