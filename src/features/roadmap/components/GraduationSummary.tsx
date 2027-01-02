"use client";

import { ButtonLink, Card, Checkbox, ProgressBar } from "@/components/ui";
import { usePrototype } from "../model/prototype-store";
import { useProgress } from "../model/graduation";
import { useState } from "react";
import { MajorProgress } from "./MajorProgress";
import { ROUTES } from "@/constants/routes";

export function GraduationSummary() {
  const state = usePrototype();
  const progress = useProgress();
  const [needed, setNeeded] = useState(true);
  const [offered, setOffered] = useState(true);
  // Filters are carried in the search URL so the receiving screen applies them.
  const search = `${ROUTES.ROADMAP_COURSES}?needed=${needed ? "1" : "0"}&offered=${offered ? "1" : "0"}`;
  return (
    <Card title="졸업요건" className="advisor-card-blue">
      <p className="advisor-caption">
        {state.settings.admissionYear}학번 · 완료 학점 기준
      </p>
      {!progress.roadmapId ? (
        <p className="advisor-caption">졸업요건을 불러오는 중…</p>
      ) : progress.status === "unknown" ? (
        <p className="advisor-caption">
          이 학번의 졸업요건 자료가 없어 완료 학점만 표시합니다. (완료{" "}
          {progress.totalCredits}학점)
        </p>
      ) : (
        <ProgressBar
          label="총 학점"
          value={progress.totalCredits}
          max={progress.requiredCredits ?? 0}
        />
      )}
      <MajorProgress progress={progress} />
      <hr className="advisor-divider" />
      <h3 className="advisor-strong">과목 검색 필터</h3>
      <Checkbox checked={needed} onChange={setNeeded}>
        부족한 이수구분 우선
      </Checkbox>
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
