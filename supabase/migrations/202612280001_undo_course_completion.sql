begin;

create or replace function public.undo_course_completion(todo_id uuid, next_status text)
returns void language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  item public.todos%rowtype;
begin
  if next_status is null or next_status not in ('planned', 'in_progress') then
    raise exception 'Invalid status' using errcode = '22023';
  end if;

  select * into strict item from public.todos
  where id = todo_id and user_id = auth.uid() and type = 'course'
  for update;

  if item.status <> 'done' then
    return;
  end if;

  -- 같은 과목을 여러 계획에서 동시에 취소해도 마지막 완료 항목만 이력을 지운다.
  perform 1 from public.course_history
  where user_id = item.user_id and course_id = item.course_id
  for update;

  update public.todos set status = next_status where id = todo_id;
  delete from public.course_history
  where user_id = item.user_id and course_id = item.course_id and term = item.term
    and not exists (
      select 1 from public.todos t
      where t.user_id = item.user_id and t.course_id = item.course_id
        and t.term = item.term and t.status = 'done'
    );
end;
$$;

revoke all on function public.undo_course_completion(uuid, text) from public, anon;
grant execute on function public.undo_course_completion(uuid, text) to authenticated;
commit;
