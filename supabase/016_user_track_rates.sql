-- Applied to the Supabase project as migration "user_track_rates"
-- The user's own yearly return and management fee per investment track. No row = the app's default for that track.
create table public.user_track_rates (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  track_id text not null check (char_length(track_id) between 1 and 30),
  return_pct numeric not null check (return_pct >= 0 and return_pct <= 100),
  fee_pct numeric not null default 0 check (fee_pct >= 0 and fee_pct <= 10),
  updated_at timestamptz not null default now(),
  primary key (user_id, track_id)
);
alter table public.user_track_rates enable row level security;
create policy "track_rates_select_own" on public.user_track_rates for select to authenticated using ((select auth.uid()) = user_id);
create policy "track_rates_insert_own" on public.user_track_rates for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "track_rates_update_own" on public.user_track_rates for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "track_rates_delete_own" on public.user_track_rates for delete to authenticated using ((select auth.uid()) = user_id);
revoke all on public.user_track_rates from anon;
