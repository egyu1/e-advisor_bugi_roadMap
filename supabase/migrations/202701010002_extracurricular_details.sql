-- 비교과 상세 칸 추가(신청 마감일·포인트·설명·대상).
-- 칸만 추가하고 기존 행·칸은 바꾸지 않는다. 모두 비워 둘 수 있다.
begin;

alter table public.extracurriculars
  add column apply_end date,
  add column points_note text check (char_length(points_note) <= 200),
  add column description text check (char_length(description) <= 1000),
  add column target text check (char_length(target) <= 300);

comment on column public.extracurriculars.apply_end is
  '신청 마감일(한국 시간). 비어 있으면 신청 기간 미확인. 오늘보다 이르면 지난 모집(다음 회차 참고용)으로 표시한다.';
comment on column public.extracurriculars.points_note is
  '공지에 적힌 비교과 포인트 문구(예: 50점, 주당 5점). 비어 있으면 포인트 미확인이며 0점으로 계산하지 않는다.';
comment on column public.extracurriculars.description is '활동 요약.';
comment on column public.extracurriculars.target is '신청 대상.';

commit;
