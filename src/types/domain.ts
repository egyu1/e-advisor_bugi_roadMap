/**
 * 부기로드맵 V2 핵심 도메인 타입 뼈대
 * 실제 API 스키마 및 상태 관리 설계 시 각 feature로 세분화할 수 있습니다.
 */

export interface StudentProfile {
  id: string;
  name: string;
  major: string;
  grade: number;
  admissionYear: number;
  targetJobId?: string;
}

export interface CareerTrack {
  id: string;
  name: string;
  description: string;
}

export interface JobRole {
  id: string;
  name: string;
  description: string;
  trackId?: string;
}

export type CourseCategory = "전필" | "전선" | "교양" | "기타";

export interface CourseItem {
  id: string;
  name: string;
  category: CourseCategory;
  credits: number;
  offeredSemesters?: string[];
}

export interface SemesterPlan {
  id: string;
  label: string;
  maxCredits: number;
  courses: CourseItem[];
}

export interface ExtracurricularActivity {
  id: string;
  title: string;
  category: string;
  targetSemester?: string;
}

export type PortfolioPreviewMode = "counseling" | "career";
