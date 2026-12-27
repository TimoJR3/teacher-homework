-- This is applied only by demo/schema.mjs inside a new, empty test project.
-- A newly created hosted database may not grant any Data API privileges by default.
revoke all on public.profiles, public.topics, public.assignments, public.assignment_students,
  public.submissions, public.marks, public.notes, public.study_days from public, anon, authenticated;
grant usage on schema public to authenticated;
grant select on public.profiles, public.topics, public.assignments, public.assignment_students,
  public.submissions, public.marks, public.notes, public.study_days to authenticated;
grant insert(title,description,due_at), update(title,description,due_at,textbook), delete on public.assignments to authenticated;
grant insert(assignment_id,student_id), delete on public.assignment_students to authenticated;
grant insert(assignment_id,student_id,body), update(status) on public.submissions to authenticated;
grant insert(submission_id,start_offset,end_offset,quote,topic_id,comment), update(student_fix), delete on public.marks to authenticated;
grant insert(body,kind), update(body,kind), delete on public.notes to authenticated;
grant insert on public.study_days to authenticated;

-- GoTrue can apply app_metadata after INSERT. Require a single-use random invite
-- committed by the installer instead. User-supplied names and roles grant nothing.
create table demo_private.invites (
  email text primary key,
  code text not null,
  expires_at timestamptz not null default now() + interval '5 minutes'
);
revoke all on demo_private.invites from public, anon, authenticated;
create function demo_private.fixture_only() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from demo_private.invites
    where email = new.email and code = new.raw_user_meta_data ->> 'notebook_invite'
      and expires_at > now();
  if not found then raise exception 'Closed test project'; end if;
  new.raw_user_meta_data := new.raw_user_meta_data - 'notebook_invite';
  return new;
end $$;
create trigger notebook_fixture_only before insert on auth.users for each row
  execute function demo_private.fixture_only();
revoke all on function demo_private.fixture_only() from public, anon, authenticated;

create table demo_private.installation (
  binding text primary key,
  version int not null check (version=1)
);
revoke all on demo_private.installation, demo_private.roster from public, anon, authenticated;
notify pgrst, 'reload schema';
