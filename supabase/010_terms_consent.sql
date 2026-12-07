-- Applied to the Supabase project as migration "profiles_terms_consent"
-- When and which version of the terms and privacy policy the user approved.
alter table public.profiles
  add column if not exists terms_accepted_at timestamptz,
  add column if not exists terms_version text check (terms_version is null or char_length(terms_version) <= 30);
