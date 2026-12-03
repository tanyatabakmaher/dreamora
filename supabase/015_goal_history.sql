-- Applied to the Supabase project as migration "goal_history"
-- Earlier periods of a goal, so a change of deposit or track (or a one-time sum) counts only from the day it was made:
-- [{ until, deposit, ret, add? }], see src/lib/calc.js.
alter table public.goals
  add column history jsonb not null default '[]'::jsonb
  check (jsonb_typeof(history) = 'array' and jsonb_array_length(history) <= 200);
