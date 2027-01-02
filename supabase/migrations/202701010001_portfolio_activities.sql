-- 포트폴리오 활동(프로젝트·수상·자격증)과 결과물 파일 저장소
-- 실행 전 검토용 초안. 새 테이블·버킷·정책만 만들고 기존 데이터는 건드리지 않는다.
begin;

-- 1) 활동 테이블 ---------------------------------------------------------------
create table public.activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (user_id) on delete cascade,
  kind text not null check (kind in ('project', 'award', 'certificate')),
  term text check (term ~ '^\d{4}-[12]$'),                       -- 활동 학기(예: 2026-2)
  title text not null check (char_length(btrim(title)) between 1 and 100), -- 프로젝트명 / 대회명 / 자격증명

  -- 프로젝트
  started_on date,
  ended_on date,
  role text check (char_length(role) <= 100),                     -- 담당 역할
  team_size text check (char_length(team_size) <= 50),            -- 팀 규모(예: 4인 팀)

  -- 수상·자격증
  achieved_on date,                                               -- 수상일 / 취득일
  organization text check (char_length(organization) <= 100),     -- 주최 기관 / 발급 기관
  award_rank text check (char_length(award_rank) <= 100),         -- 상명·등급
  award_type text check (award_type in ('team', 'individual')),   -- 수상 구분
  related_project_id uuid,                                        -- 수상의 출품작(내 프로젝트)

  -- 공통
  description text check (char_length(description) <= 5000),     -- 주요 기여와 개선 과정 / 수상 내용
  link text check (link is null or (char_length(link) <= 2048 and link ~* '^https?://')),
  photos jsonb not null default '[]'::jsonb,                      -- [{ "path": "...", "caption": "..." }] 최대 6장
  attachments jsonb not null default '[]'::jsonb,                 -- [{ "path": "...", "name": "..." }] 최대 5개
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint activities_period check (ended_on is null or started_on is null or ended_on >= started_on),
  constraint activities_photos check (jsonb_typeof(photos) = 'array' and jsonb_array_length(photos) <= 6),
  constraint activities_attachments check (jsonb_typeof(attachments) = 'array' and jsonb_array_length(attachments) <= 5),
  constraint activities_user_id_id unique (user_id, id),
  -- 출품작은 같은 학생의 활동만 연결할 수 있다(삭제되면 연결만 해제)
  constraint activities_related_project foreign key (user_id, related_project_id)
    references public.activities (user_id, id) on delete set null (related_project_id)
);

comment on table public.activities is '포트폴리오 활동 기록(프로젝트·수상·자격증). 학생 본인만 조회·수정한다.';
comment on column public.activities.photos is '결과물 사진 목록. path 는 portfolio-files 버킷 안의 경로({user_id}/...).';
comment on column public.activities.attachments is '첨부파일 목록. path 는 portfolio-files 버킷 안의 경로({user_id}/...).';

create index activities_user_term_idx on public.activities (user_id, term);

-- 수정 시각 자동 갱신
create or replace function public.activities_touch_updated_at()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger activities_touch_updated_at
before update on public.activities
for each row execute function public.activities_touch_updated_at();

-- 본인 행만 접근(RLS)
alter table public.activities enable row level security;

create policy activities_select_own on public.activities
  for select to authenticated using (user_id = auth.uid());
create policy activities_insert_own on public.activities
  for insert to authenticated with check (user_id = auth.uid());
create policy activities_update_own on public.activities
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy activities_delete_own on public.activities
  for delete to authenticated using (user_id = auth.uid());

grant select, insert, update, delete on public.activities to authenticated;

-- 2) 결과물 파일 버킷(비공개) -----------------------------------------------------
-- 사진·PDF 만, 파일당 최대 10MB(사진 5MB 제한은 API 에서 추가 검사).
-- 파일 경로는 {user_id}/{activity_id}/{파일명} 으로 저장하고, 화면에는 서명된 임시 주소로만 보여 준다.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portfolio-files', 'portfolio-files', false, 10485760,
        array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

create policy portfolio_files_select_own on storage.objects
  for select to authenticated
  using (bucket_id = 'portfolio-files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy portfolio_files_insert_own on storage.objects
  for insert to authenticated
  with check (bucket_id = 'portfolio-files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy portfolio_files_update_own on storage.objects
  for update to authenticated
  using (bucket_id = 'portfolio-files' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'portfolio-files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy portfolio_files_delete_own on storage.objects
  for delete to authenticated
  using (bucket_id = 'portfolio-files' and (storage.foldername(name))[1] = auth.uid()::text);

commit;
