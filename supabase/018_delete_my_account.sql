-- Applied to the Supabase project as migration "delete_my_account"
-- A user deletes their own account. Everything of theirs goes with it (goals, budget, notifications, profile, track rates: all reference auth.users with on delete cascade).
-- Before that, the people they share goals with are told: members of a goal they own get "goalDeleted"; the owner of a goal they were a member of gets "goalLeft"
-- (the goal stays, private if nobody else is left). Public goals have no members and are simply deleted. Runs as a function because clients cannot write other users' notifications or delete auth users.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); my_name text;
begin
  if me is null then raise exception 'not allowed' using errcode = '42501'; end if;
  my_name := public.display_name_of(me);
  insert into public.notifications (user_id, goal_id, goal_name, type, date, payload)
  select gm.user_id, null, g.name, 'goalDeleted', current_date, jsonb_build_object('fromName', my_name)
  from public.goals g join public.goal_members gm on gm.goal_id = g.id
  where g.user_id = me and gm.status = 'joined' and gm.user_id is not null and gm.user_id <> me;
  insert into public.notifications (user_id, goal_id, goal_name, type, date, payload)
  select g.user_id, g.id, g.name, 'goalLeft', current_date, jsonb_build_object('fromName', my_name)
  from public.goal_members gm join public.goals g on g.id = gm.goal_id
  where gm.user_id = me and gm.status = 'joined' and g.user_id <> me;
  delete from auth.users where id = me;
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
