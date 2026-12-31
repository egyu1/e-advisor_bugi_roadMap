"use client";

import { AdvisorShell } from "@/components/layout/AdvisorShell";
import { Button, ButtonLink, Card, Field } from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import { usePortfolioContext } from "../model/context";
import type { PortfolioPreviewMode } from "@/types/domain";
import {
  safeProjectUrl,
  updatePortfolio,
  usePortfolio,
} from "../model/portfolio-store";

export function PortfolioPreview() {
  const { roadmap, jobName, completed: allCompleted, nextPlan } = usePortfolioContext();
  const draft = usePortfolio();
  const career = draft.mode === "career";
  const completed = allCompleted.filter((course) => draft.selectedCourseIds.includes(course.courseId));
  const projects = draft.projects.filter((project) => project.selected);
  const sections = {
    plan: draft.includePlan ? (
      <section className="portfolio-document-section" key="plan">
        <h3>진로 목표와 학업 계획</h3>
        <p className="advisor-caption">대표 로드맵 · {roadmap?.title ?? "없음"}</p>
        <p className="advisor-body">{nextPlan || "다음 학기 계획을 로드맵에서 정리해 보세요."}</p>
      </section>
    ) : null,
    courses: (
      <section className="portfolio-document-section" key="courses">
        <h3>완료한 교과</h3>
        {completed.length ? (
          <>
            <p className="advisor-caption">
              {completed.map((course) => course.name).join(" · ")}
            </p>
            {draft.introduction && (
              <p className="advisor-body">{draft.introduction}</p>
            )}
          </>
        ) : (
          <p className="advisor-caption">
            포트폴리오에 포함한 완료 교과가 없습니다.
          </p>
        )}
      </section>
    ),
    projects: (
      <section className="portfolio-document-section" key="projects">
        <h3>프로젝트 및 결과물</h3>
        {projects.length ? (
          projects.map((project) => {
            const href = safeProjectUrl(project.link);
            return (
              <div className="portfolio-project-record" key={project.id}>
                <p className="advisor-caption">{project.title}</p>
                {project.description && (
                  <p className="advisor-body">{project.description}</p>
                )}
                {href && (
                  <a
                    className="advisor-text-link portfolio-project-link"
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {href}
                  </a>
                )}
              </div>
            );
          })
        ) : (
          <p className="advisor-caption">선택한 프로젝트나 활동이 없습니다.</p>
        )}
      </section>
    ),
  };
  return (
    <div className="portfolio-preview-page">
      <AdvisorShell
        title="포트폴리오 미리보기"
        description={
          career
            ? "완료한 교과와 프로젝트 결과물을 확인합니다."
            : "상담용 자료를 확인하고, 용도에 맞게 내보냅니다."
        }
        season={career ? "night" : "spring"}
        pose={career ? 16 : 3}
        activeHref={ROUTES.PORTFOLIO}
        actions={
          <ButtonLink href={ROUTES.PORTFOLIO_EXPORT}>포트폴리오 편집</ButtonLink>
        }
      >
        <div className="advisor-grid portfolio-preview-grid">
          <article
            className="advisor-card portfolio-document"
            aria-label="포트폴리오 문서"
          >
            <p className="advisor-caption">
              {career ? "취업용 · 경험과 결과물" : "상담용 · 상담 자료"}
            </p>
            <h2>{draft.title.trim() || "제목 없는 포트폴리오"}</h2>
            <p className="advisor-body">
              {jobName}
            </p>
            {career
              ? [sections.projects, sections.courses, sections.plan]
              : [sections.plan, sections.courses, sections.projects]}
          </article>
          <Card title="내보내기" className="portfolio-export-panel">
            <Field label="출력 형식" htmlFor="portfolio-export-mode">
              <select
                id="portfolio-export-mode"
                className="advisor-input"
                value={draft.mode}
                onChange={(e) =>
                  updatePortfolio((current) => ({
                    ...current,
                    mode: e.target.value as PortfolioPreviewMode,
                  }))
                }
              >
                <option value="counseling">상담용 PDF</option>
                <option value="career">취업용 PDF</option>
              </select>
            </Field>
            <div>
              <Button onClick={() => window.print()}>화면 그대로 PDF로 인쇄</Button>
            </div>
            {draft.id ? (
              <p className="advisor-caption">
                <a className="advisor-text-link" href={`/api/portfolios/${draft.id}/export?format=pdf`}>
                  서버에서 만든 PDF 내려받기
                </a>{" "}
                · 마지막으로 저장한 내용 기준
              </p>
            ) : (
              <p className="advisor-caption">편집 화면에서 저장하면 서버 PDF도 내려받을 수 있습니다.</p>
            )}
            <hr className="advisor-divider" />
            <h3 className="advisor-strong">
              {career ? "상담용 미리보기" : "취업용 공유 페이지"}
            </h3>
            <p className="advisor-body">
              {career
                ? "상담용에서는 다음 학기 계획과 진로 목표를 먼저 확인할 수 있습니다."
                : "포트폴리오 편집에서 취업용을 선택하면 완료한 경험과 결과물 중심으로 미리 볼 수 있습니다."}
            </p>
            <div>
              <Button
                variant="secondary"
                onClick={() =>
                  updatePortfolio((current) => ({
                    ...current,
                    mode: career ? "counseling" : "career",
                  }))
                }
              >
                {career ? "상담용으로 전환" : "취업용으로 전환"}
              </Button>
            </div>
            <p className="advisor-caption">
              온라인 공유 링크는 아직 없습니다.
            </p>
          </Card>
        </div>
      </AdvisorShell>
    </div>
  );
}
