-- Loaded only into a fresh local Supabase stack by demo/run.mjs, never by db push.
begin;
do $$
begin
  if current_setting('notebook.test_stack', true) is distinct from 'isolated'
    or exists (select 1 from auth.users)
    or exists (select 1 from public.assignments) then
    raise exception 'Expected an empty disposable demo database';
  end if;
end $$;

create schema demo_private;
revoke all on schema demo_private from public, anon, authenticated;
create table demo_private.roster (
  teacher_id uuid not null references public.profiles(id),
  student_id uuid not null references public.profiles(id),
  primary key (teacher_id,student_id)
);
create function demo_private.teaches(sid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from demo_private.roster
    where teacher_id = auth.uid() and student_id = sid)
$$;
revoke all on function demo_private.teaches(uuid) from public;
grant usage on schema demo_private to authenticated;
grant execute on function demo_private.teaches(uuid) to authenticated;

-- Owner checks must also apply when an existing permissive teacher policy matches.
create policy demo_roster on public.profiles as restrictive for select to authenticated
  using (id = auth.uid() or demo_private.teaches(id));

create or replace function public.can_see_assignment(aid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.assignments a where a.id = aid and
      (a.created_by = auth.uid() or exists (
        select 1 from public.assignment_students r
        join demo_private.roster d on d.student_id=r.student_id and d.teacher_id=a.created_by
        where r.assignment_id=aid and r.student_id=auth.uid()
      ))
  )
$$;

create policy demo_assignments on public.assignments as restrictive for all to authenticated
  using (case when public.is_teacher() then created_by=auth.uid() else public.can_see_assignment(id) end)
  with check (created_by=auth.uid() and public.is_teacher());
create policy demo_recipients on public.assignment_students as restrictive for all to authenticated
  using (public.can_see_assignment(assignment_id) and
    (student_id=auth.uid() or demo_private.teaches(student_id)))
  with check (public.can_see_assignment(assignment_id) and demo_private.teaches(student_id));
create policy demo_submissions on public.submissions as restrictive for all to authenticated
  using (public.can_see_assignment(assignment_id) and
    (student_id=auth.uid() or demo_private.teaches(student_id)))
  with check (public.can_see_assignment(assignment_id) and
    (student_id=auth.uid() or demo_private.teaches(student_id)));
create policy demo_marks on public.marks as restrictive for all to authenticated
  using (exists (select 1 from public.submissions s where s.id=submission_id))
  with check (exists (select 1 from public.submissions s where s.id=submission_id));

-- This exercise is text-only. Do not share any media, boards or editable global topics.
do $$
declare obj text;
begin
  foreach obj in array array['public.materials','public.assignment_pages','public.books','public.boards',
    'public.board_pages','public.board_strokes','storage.objects'] loop
    execute format('create policy demo_off on %s as restrictive for all to authenticated using (false) with check (false)',obj);
  end loop;
end $$;
revoke insert, update, delete on public.topics from authenticated;
insert into public.topics(name,rule,sort_order) values
  ('Present Simple','В утверждении после he, she или it к глаголу обычно добавляется -s.',1);

-- An entire correction round succeeds or fails together, under the caller's RLS.
create function public.submit_demo_fixes(p_assignment uuid,p_submission uuid,p_fixes jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
declare m record; n int := 0; correction text;
begin
  perform 1 from public.submissions
    where id=p_submission and assignment_id=p_assignment and student_id=auth.uid() and status='returned'
    for update;
  if not found or jsonb_typeof(p_fixes) is distinct from 'object' then
    raise exception 'Работа недоступна для исправления';
  end if;
  for m in select id from public.marks where submission_id=p_submission order by id for update loop
    correction := btrim(p_fixes->>m.id::text);
    if jsonb_typeof(p_fixes->m.id::text) is distinct from 'string'
      or coalesce(correction,'') !~ '[^[:space:]]' then
      raise exception 'Нужно исправить каждую пометку';
    end if;
    update public.marks set student_fix=correction where id=m.id;
    if not found then raise exception 'Пометка недоступна'; end if;
    n := n+1;
  end loop;
  if n=0 or n<>(select count(*) from jsonb_object_keys(p_fixes)) then
    raise exception 'Проверьте список пометок';
  end if;
  update public.submissions set status='fixed' where id=p_submission;
  if not found then raise exception 'Работа недоступна'; end if;
end $$;
revoke execute on function public.submit_demo_fixes(uuid,uuid,jsonb) from public, anon;
grant execute on function public.submit_demo_fixes(uuid,uuid,jsonb) to authenticated;
notify pgrst, 'reload schema';
commit;
