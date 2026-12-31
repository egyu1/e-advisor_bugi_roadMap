"use client";

import { useState } from "react";
import { ButtonLink, Card, Checkbox, ProgressBar } from "@/components/ui";
import { ApiGate } from "@/components/layout/ApiState";
import { ROUTES } from "@/constants/routes";
import { useApi } from "@/lib/client/api";
import { useMe, type Progress } from "@/lib/client/data";
import { MajorProgress } from "./MajorProgress";

export function GraduationSummary({ roadmapId }: { roadmapId: string }) {
  const progress = useApi<Progress>(`/api/roadmaps/${roadmapId}/progress`);
  const me = useMe();
  const [offered, setOffered] = useState(true);
  const search = `${ROUTES.ROADMAP_COURSES}?offered=${offered ? "1" : "0"}`;
  const data = progress.data;
  return (
    <Card title="졸업요건" className="advisor-card-blue">
      <p className="advisor-caption">
        {me.data?.profile ? `${me.data.profile.admissionYear}학번 · ` : ""}이수 완료로 표시한 과목 기준
      </p>
      <ApiGate loading={progress.loading && !data} error={progress.error} onRetry={progress.reload}>
        {data && (
          <>
            <ProgressBar label="총 학점" value={Number(data.totalCredits)} max={Number(data.requiredCredits ?? 0)} />
            {data.requiredCredits === null && (
              <p className="advisor-caption">인정 학점 {data.totalCredits}학점 · 졸업 기준 학점 미등록</p>
            )}
            <MajorProgress progress={data} />
          </>
        )}
      </ApiGate>
      <hr className="advisor-divider" />
      <h3 className="advisor-strong">과목 검색 필터</h3>
      <Checkbox checked={offered} onChange={setOffered}>
        선택 학기 개설 과목만
      </Checkbox>
      <div className="advisor-row">
        <ButtonLink href={search}>과목 찾기</ButtonLink>
        <ButtonLink href={ROUTES.ROADMAP_PROGRESS}>이수 내역 입력</ButtonLink>
      </div>
    </Card>
  );
}
