# MindFlow database migrations

Run these **in order** on your Supabase project (SQL Editor).

| Order | File | Purpose |
|-------|------|---------|
| 1 | `setup.sql` | Core tables, RLS, pgvector search |
| 2 | `setup_adaptive.sql` | Topic scores, adaptive quiz |
| 3 | `setup_study_sessions.sql` | Session analytics (heatmap, weekly charts) |
| 4 | `setup_citations.sql` | Source text, flashcard citations |
| 5 | `server/migrations/2026-12-04-add-user-stats-achievements-and-deck-update-policy.sql` | `user_stats.achievements` column + deck update RLS policy |

## Quick verify

After running migrations 3–5:

```sql
select column_name from information_schema.columns
where table_name = 'study_sessions';

select column_name from information_schema.columns
where table_name = 'flashcards' and column_name in ('source_excerpt', 'source_section');

select column_name from information_schema.columns
where table_name = 'decks' and column_name = 'source_text';

select column_name from information_schema.columns
where table_name = 'user_stats' and column_name = 'achievements';
```

## Production checklist

- [ ] All five migration files applied
- [ ] `GEMINI_API_KEY` or `GROQ_API_KEY` set on API server (`AI_ALLOW_PAID_MODELS=false` by default)
- [ ] `CORS_ALLOWED_ORIGINS` set on API server if using preview or custom frontend domains
- [ ] `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` on frontend
- [ ] `VITE_API_URL` points to deployed API `/api`

## Embedding model update & cutover backfill plan

MindFlow now uses Google's supported `gemini-embedding-001` model (`outputDimensionality=768`, L2-normalized on the server) instead of the retired `text-embedding-004` model. Because `768` dimensions match the existing `flashcards.embedding vector(768)` column and `match_flashcards(query_embedding vector(768), ...)` RPC in `setup.sql`, no breaking column resize migration is required.

However, because both models emit 768 floats while occupying **different vector spaces** and `public.flashcards` has no `embedding_model` column in `setup.sql`, leaving pre-cutover `text-embedding-004` vectors in place would let `match_flashcards` silently mix incompatible vectors and produce corrupted similarity scores.

**Mandatory cutover sequence to prevent silent vector mixing:**

1. **Snapshot legacy row counts** (in Supabase SQL Editor):
   ```sql
   select count(*) as total_cards,
          count(embedding) as embedded_cards
   from public.flashcards;
   ```
2. **Take a backup (recommended if rolling back) and invalidate all pre-cutover `text-embedding-004` embeddings during deploy cutover BEFORE saving new `gemini-embedding-001` cards**:
   ```sql
   -- Optional rollback backup outside public schema queries:
   -- create table if not exists public.flashcards_embedding_backup_20261204 as
   -- select id, embedding, created_at from public.flashcards where embedding is not null;

   update public.flashcards
   set embedding = null
   where embedding is not null;
   ```
   Clearing stale embeddings is safe because `match_flashcards` filters `where flashcards.embedding is not null`, and `POST /api/chat` falls back to keyword text chunks while cards have `null` embeddings.
3. **Deploy the updated backend (`gemini-embedding-001`, `outputDimensionality=768`, L2-normalized)** cleanly after step 2 so every newly populated vector belongs strictly to the `gemini-embedding-001` vector space.
4. **Re-embed rows where `embedding is null` gradually** in small batches (for example by deck, honoring `AI_EMBEDDING_CONCURRENCY=2` so background refreshes stay within your project's free-tier `gemini-embedding-001` quota shown at `aistudio.google.com/rate-limit`).
5. **If you ever change `GEMINI_EMBEDDING_DIMENSIONS` away from `768`** (for example to `1536` or `3072`), run step 2 first to null all existing vectors, alter `public.flashcards.embedding` (`vector(N)`) and `match_flashcards(query_embedding vector(N), ...)`, and then backfill.
