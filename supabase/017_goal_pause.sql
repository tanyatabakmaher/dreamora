-- Pausing a goal: the date it was paused; null while it is active. Additive only.
alter table public.goals add column paused_at date;
