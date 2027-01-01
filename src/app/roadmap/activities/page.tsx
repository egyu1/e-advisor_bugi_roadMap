import { AdvisorShell } from "@/components/layout/AdvisorShell";
import { ButtonLink, Card, EmptyState } from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import { RoadmapTabs } from "@/features/roadmap/components/RoadmapTabs";
import { ActivityPlans } from "@/features/roadmap/components/ActivityPlans";

export default function RoadmapActivitiesPage() {
  return (
    <AdvisorShell
      title="직무 관련 비교과 추천"
      description="목표 직무에 도움이 되는 비교과 활동과 학기별 계획을 확인하는 공간이에요."
      season="summer"
      actions={<ButtonLink href={ROUTES.ROADMAP}>로드맵으로</ButtonLink>}
    >
      <RoadmapTabs active="activities" />
      <div className="advisor-grid">
        <Card title="추천 비교과 활동">
          <EmptyState>
            추천할 비교과 활동을 준비하고 있어요.
            <br />
            활동 정보가 준비되면 이곳에서 확인할 수 있어요.
          </EmptyState>
        </Card>
        <Card title="활동 상세">
          <EmptyState>
            아직 표시할 활동 정보가 없어요.
            <br />
            활동별 내용과 참여 정보를 이곳에서 안내할 예정이에요.
          </EmptyState>
        </Card>
      </div>
      <Card title="내 비교과 계획">
        <ActivityPlans />
        <div className="advisor-row">
          <ButtonLink href={ROUTES.ROADMAP}>학기별 계획 보기</ButtonLink>
          <ButtonLink href={ROUTES.ROADMAP_PROGRESS}>이수 현황 보기</ButtonLink>
          <ButtonLink href={ROUTES.PORTFOLIO}>내 포트폴리오</ButtonLink>
        </div>
      </Card>
    </AdvisorShell>
  );
}
