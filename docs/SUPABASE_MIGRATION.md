# Supabase Migration Protocol & Verification Guide

**Target Project:** `vulmczkxkstflljmyvlt`
**Supabase URL:** `https://vulmczkxkstflljmyvlt.supabase.co`
**Publishable Key:** `sb_publishable_sa6uBT6kP-_hAtaUUuHSgQ_f1XG9LqP`
**Dashboard URL:** `https://supabase.com/dashboard/project/vulmczkxkstflljmyvlt`
**Migration File:** `supabase/migrations/0001_init.sql`

---

## 1. Overview

This document specifies the authoritative deployment and verification steps for applying the Celebration Copilot database schema to the fresh Supabase project (`vulmczkxkstflljmyvlt`).

The migration creates the `public.events` table, sets up foreign keys to `auth.users`, establishes optimized Row-Level Security (RLS) policies matching Supabase 2026 best practices, and defines the atomic Compare-and-Swap stored procedure `update_event_plan`.

---

## 2. Migration Execution Options

### Option A: Via Supabase Dashboard SQL Editor (Instant & Direct)
1. Open the SQL Editor in the Supabase Dashboard:
   ðŸ‘‰ [https://supabase.com/dashboard/project/vulmczkxkstflljmyvlt/sql/new](https://supabase.com/dashboard/project/vulmczkxkstflljmyvlt/sql/new)
2. Copy and paste the complete contents of `supabase/migrations/0001_init.sql` (shown below in Section 3).
3. Click **Run** (or press `Ctrl + Enter` / `Cmd + Enter`).
4. Ensure the output displays: `Success. No rows returned`.

### Option B: Via Supabase CLI (Automated / CI)
```bash
# Link project to local CLI
npx supabase link --project-ref vulmczkxkstflljmyvlt

# Push migrations to remote database
npx supabase db push
```

---

## 3. Authoritative Migration Script (`0001_init.sql`)

```sql
-- ============================================================================
-- Celebration Copilot: Authoritative Schema Migration (0001_init.sql)
-- Target: Supabase PostgreSQL (vulmczkxkstflljmyvlt)
-- ============================================================================

-- 1. Create events table
CREATE TABLE IF NOT EXISTS public.events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  plan JSONB NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 2. Performance & look-up index on owner
CREATE INDEX IF NOT EXISTS idx_events_user_id ON public.events(user_id);

-- 3. Enable and force Row Level Security
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events FORCE ROW LEVEL SECURITY;

-- 4. RLS Policy: SELECT (Read only own events)
DROP POLICY IF EXISTS "Users can only read own events" ON public.events;
CREATE POLICY "Users can only read own events"
ON public.events
FOR SELECT
TO authenticated
USING ((select auth.uid()) = user_id);

-- 5. RLS Policy: INSERT (Insert only with caller's auth.uid())
DROP POLICY IF EXISTS "Users can only insert own events" ON public.events;
CREATE POLICY "Users can only insert own events"
ON public.events
FOR INSERT
TO authenticated
WITH CHECK ((select auth.uid()) = user_id);

-- 6. RLS Policy: UPDATE (Update only own events; prevents owner reassignment)
DROP POLICY IF EXISTS "Users can only update own events" ON public.events;
CREATE POLICY "Users can only update own events"
ON public.events
FOR UPDATE
TO authenticated
USING ((select auth.uid()) = user_id)
WITH CHECK ((select auth.uid()) = user_id);

-- 7. RLS Policy: DELETE (Delete only own events)
DROP POLICY IF EXISTS "Users can only delete own events" ON public.events;
CREATE POLICY "Users can only delete own events"
ON public.events
FOR DELETE
TO authenticated
USING ((select auth.uid()) = user_id);

-- 8. Explicit grants for PostgREST Data API exposure
GRANT ALL ON TABLE public.events TO authenticated;
GRANT ALL ON TABLE public.events TO service_role;

-- 9. Atomic Concurrency Update Function (Compare-and-Swap)
CREATE OR REPLACE FUNCTION update_event_plan(
  p_event_id UUID,
  p_plan JSONB,
  p_expected_version INT
)
RETURNS SETOF public.events
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
BEGIN
  RETURN QUERY
  UPDATE public.events
  SET plan = p_plan,
      revision = revision + 1,
      updated_at = timezone('utc'::text, now())
  WHERE id = p_event_id
    AND user_id = (select auth.uid())
    AND revision = p_expected_version
  RETURNING *;
END;
$$;

-- Backward-compatible overload
CREATE OR REPLACE FUNCTION update_event_plan(
  p_event_id UUID,
  p_expected_revision INT,
  p_new_plan JSONB
)
RETURNS SETOF public.events
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
BEGIN
  RETURN QUERY
  UPDATE public.events
  SET plan = p_new_plan,
      revision = revision + 1,
      updated_at = timezone('utc'::text, now())
  WHERE id = p_event_id
    AND user_id = (select auth.uid())
    AND revision = p_expected_revision
  RETURNING *;
END;
$$;

-- Explicit function grants for stored procedures
GRANT EXECUTE ON FUNCTION update_event_plan(UUID, JSONB, INT) TO authenticated;
GRANT EXECUTE ON FUNCTION update_event_plan(UUID, JSONB, INT) TO service_role;
GRANT EXECUTE ON FUNCTION update_event_plan(UUID, INT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION update_event_plan(UUID, INT, JSONB) TO service_role;
```

---

## 4. Post-Migration Verification Queries

Run the following SQL queries in the SQL editor to verify that all components were created correctly:

### Query 1: Verify Table and Column Schema
```sql
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'events'
ORDER BY ordinal_position;
```
*Expected: 6 rows (`id`, `user_id`, `plan`, `revision`, `created_at`, `updated_at`).*

### Query 2: Verify RLS Configuration
```sql
SELECT relname, relrowsecurity, relforcerowsecurity
FROM pg_class
WHERE relname = 'events';
```
*Expected: `relrowsecurity = true`, `relforcerowsecurity = true`.*

### Query 3: Verify RLS Policies
```sql
SELECT policyname, cmd, roles, qual, with_check
FROM pg_policies
WHERE tablename = 'events';
```
*Expected: 4 policies (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) all targeting `authenticated`.*

### Query 4: Verify PostgREST Table Exposure
Using curl or an HTTP client:
```bash
curl -I "https://vulmczkxkstflljmyvlt.supabase.co/rest/v1/events?select=count" \
  -H "apikey: sb_publishable_sa6uBT6kP-_hAtaUUuHSgQ_f1XG9LqP" \
  -H "Authorization: Bearer sb_publishable_sa6uBT6kP-_hAtaUUuHSgQ_f1XG9LqP"
```
*Expected: HTTP 200 OK (with `content-range: */0`), confirming the endpoint is exposed and reachable via PostgREST.*

---

## 5. Rollback Procedure

If needed, the migration can be safely reverted without affecting authentication or other projects:
```sql
DROP FUNCTION IF EXISTS update_event_plan(UUID, JSONB, INT);
DROP FUNCTION IF EXISTS update_event_plan(UUID, INT, JSONB);
DROP TABLE IF EXISTS public.events CASCADE;
```
