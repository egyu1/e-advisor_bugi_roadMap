-- 백엔드 API 변경 요청서(팀원 제안)의 스키마 변경 3가지. 새 칸·새 테이블 추가만 하고 기존 데이터는 바꾸지 않는다.
--   1) 대표 로드맵·희망 직무(요청서 1절): profiles.primary_roadmap_id, profiles.target_job_id
--   2) 선배 로드맵 공개용 별칭·소개(요청서 5절): roadmaps.author_alias, roadmaps.description + public_roadmaps 뷰에 노출
--   3) 이전 관심사 기록(요청서 2절 career-context): career_interests 테이블
begin;

-- 1) 대표 로드맵(삭제되면 null, 자동으로 다른 로드맵을 고르지 않음)과 대표가 없을 때 쓰는 희망 직무
alter table public.profiles
  add column primary_roadmap_id uuid references public.roadmaps (id) on delete set null,
  add column target_job_id text references public.jobs (id) on delete set null;
comment on column public.profiles.primary_roadmap_id is '대표 로드맵. 기본 계획과 목표 직무에 쓴다. 로드맵을 지우면 null.';
comment on column public.profiles.target_job_id is '대표 로드맵이 없을 때 직접 지정한 희망 직무.';

-- 2) 공개용 별칭과 소개(작성자 실명·입학 연도는 계속 노출하지 않음)
alter table public.roadmaps
  add column author_alias text check (author_alias is null or char_length(btrim(author_alias)) between 1 and 20),
  add column description text check (description is null or char_length(description) <= 300);
comment on column public.roadmaps.author_alias is '공개 화면에 보일 작성자 별칭(선택). 실명 대신 쓴다.';
comment on column public.roadmaps.description is '로드맵 소개(선택, 300자). 공개하면 선배 로드맵 목록·상세에 보인다.';

-- 기존 뷰 정의 그대로에 author_alias, description 두 칸만 뒤에 붙인다(권한은 유지된다)
create or replace view public.public_roadmaps with (security_barrier = true) as
 select r.id, p.major_id, case when show_identity then title end title,
 case when show_identity then job_id end job_id,
 (select jsonb_agg(jsonb_build_object('term', s.key, 'creditLimit', s.value->'creditLimit',
 'memo', case when show_term_notes then s.value->>'memo' end,
 'items', coalesce((select jsonb_agg(jsonb_build_object('courseId', t.course_id, 'activityId', t.activity_id)
 order by t.position, t.id) from public.todos t where t.roadmap_id = r.id and t.term = s.key and
 ((show_courses and t.type = 'course') or (show_activities and t.type = 'extracurricular'))), '[]'::jsonb))
 order by s.key) from jsonb_each(r.terms) s) terms,
 r.author_alias, r.description
 from public.roadmaps r join public.profiles p using (user_id) where r.visibility = 'public' and auth.uid() is not null;

-- 3) 관심사 기록: 트랙·직무 추천을 받을 때 입력한 관심사를 남겨 다시 고를 수 있게 한다
create table public.career_interests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (user_id) on delete cascade,
  text text not null check (char_length(btrim(text)) between 1 and 500),
  track_id text,              -- 그 관심사로 추천받은 첫 트랙(소속 트랙 profiles.track_ids 와 별개)
  created_at timestamptz not null default now()
);
comment on table public.career_interests is '트랙·직무 추천 때 입력한 관심사 기록. 본인만 조회·삭제한다.';
create index career_interests_user_idx on public.career_interests (user_id, created_at desc);
alter table public.career_interests enable row level security;
create policy career_interests_select_own on public.career_interests
  for select to authenticated using (user_id = auth.uid());
create policy career_interests_insert_own on public.career_interests
  for insert to authenticated with check (user_id = auth.uid());
create policy career_interests_delete_own on public.career_interests
  for delete to authenticated using (user_id = auth.uid());
grant select, insert, delete on public.career_interests to authenticated;

commit;
