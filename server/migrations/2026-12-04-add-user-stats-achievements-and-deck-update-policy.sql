-- ==============================================================================
-- MIGRATION: Persist user achievements & allow deck updates under RLS
-- Safe and idempotent: safe to re-run in Supabase SQL Editor.
-- ==============================================================================

-- 1. Add achievements persistence column on user_stats
alter table public.user_stats
  add column if not exists achievements jsonb default '[]'::jsonb;

-- 2. Allow authenticated users to update their own decks (e.g. question_count)
drop policy if exists "Users can update their own decks" on public.decks;
create policy "Users can update their own decks"
  on public.decks for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
