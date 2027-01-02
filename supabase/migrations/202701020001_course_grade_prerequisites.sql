-- 과목 대상 학년과 선수과목(커리큘럼 노선도)
-- 기존 행·테이블은 지우지 않는다. 칼럼 추가와 새 테이블만 만든다.
begin;

-- 1) 과목 대상 학년: 강의계획서의 "대상 학년". 전학년이면 NULL.
alter table public.courses
  add column target_grade smallint check (target_grade between 1 and 4),
  add column prerequisite_note text check (char_length(prerequisite_note) <= 500);

comment on column public.courses.target_grade is '강의계획서의 대상 학년(1~4). 전학년 대상이면 NULL. 학년별 과목 추천에 사용한다.';
comment on column public.courses.prerequisite_note is '강의계획서의 선수과목 안내 원문. 화면 안내용이며 판정에는 course_prerequisites 를 쓴다.';

-- 2) 선수과목 관계: 노선도의 선(엣지)
create table public.course_prerequisites (
  course_id text not null references public.courses (id) on delete cascade,
  prerequisite_id text not null references public.courses (id) on delete cascade,
  kind text not null default 'recommended' check (kind in ('required', 'recommended')),
  primary key (course_id, prerequisite_id),
  constraint course_prerequisites_not_self check (course_id <> prerequisite_id)
);
create index course_prerequisites_prerequisite_idx on public.course_prerequisites (prerequisite_id);

comment on table public.course_prerequisites is '과목 간 선수 관계. 강의계획서 선수과목 안내에서 DB에 있는 과목만 연결했다.';
comment on column public.course_prerequisites.kind is 'required: 계획서에 필수로 적힘, recommended: 수강 권장·도움이 됨.';

-- 카탈로그와 같은 권한: 로그인 사용자 읽기, 쓰기는 service_role 만
alter table public.course_prerequisites enable row level security;
revoke all on public.course_prerequisites from public, anon, authenticated;
grant all on public.course_prerequisites to service_role;
grant select on public.course_prerequisites to authenticated;
create policy catalog on public.course_prerequisites for select to authenticated using (true);

commit;
