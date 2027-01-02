-- 포트폴리오 화면(dev-fe) 입력 칸 중 activities 에 없던 3개를 추가한다.
-- 기존 행·데이터는 바꾸지 않는다(모두 null 허용 칸 추가만).
begin;

alter table public.activities
  add column entry_title text check (char_length(entry_title) <= 100),   -- 수상: 내 프로젝트가 아닌 출품작 이름(직접 입력)
  add column cert_number text check (char_length(cert_number) <= 100),   -- 자격증: 자격번호
  add column expires_on date;                                            -- 자격증: 유효 기간(없으면 만료 없음)

comment on column public.activities.entry_title is '수상의 출품작 이름(내 프로젝트와 연결하지 않고 직접 입력한 경우)';
comment on column public.activities.cert_number is '자격증 번호(선택)';
comment on column public.activities.expires_on is '자격증 유효 기간 만료일(선택)';

commit;
