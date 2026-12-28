"use client";

import { Card, Check, Progress, ButtonLink } from "@/components/ui/advisor";
import { usePrototype } from "../model/prototype-store";
import { graduationCredits } from "../model/prototype-data";
import { useState } from "react";
import { ROUTES } from "@/constants/routes";

export function GraduationSummary() {
  const state = usePrototype();
  const credits = graduationCredits(state);
  const [needed, setNeeded] = useState(true);
  const [offered, setOffered] = useState(true);
  // Filters are carried in the search URL so the receiving screen applies them.
  const search = `${ROUTES.ROADMAP_COURSES}?needed=${needed ? "1" : "0"}&offered=${offered ? "1" : "0"}`;
  return (
    <Card title="졸업요건" className="advisor-card-blue">
      <p className="advisor-caption">
        {state.settings.admissionYear}학번 · 완료 학점 기준
      </p>
      <Progress label="총 학점" value={credits.total} max={130} />
      <Progress label="전공필수" value={credits.required} max={24} />
      <Progress label="전공선택" value={credits.elective} max={45} />
      <hr className="advisor-divider" />
      <h3 className="advisor-strong">과목 검색 필터</h3>
      <Check checked={needed} onChange={setNeeded}>
        부족한 이수구분 우선
      </Check>
      <Check checked={offered} onChange={setOffered}>
        선택 학기 개설 과목만
      </Check>
      <div className="advisor-row">
        <ButtonLink href={search}>과목 찾기</ButtonLink>
        <ButtonLink href={ROUTES.ROADMAP_PROGRESS}>이수 내역 입력</ButtonLink>
      </div>
    </Card>
  );
}
