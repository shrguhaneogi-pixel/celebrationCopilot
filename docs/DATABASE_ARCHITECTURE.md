# Celebration Copilot â€” Database Architecture Specification

**Component:** PostgreSQL & Supabase Persistence Architecture
**Document Classification:** Architectural Standard
**Revision:** 2.0 (Post-Recovery & Dual-Mode Alignment)
**Author:** Principal Database Architect & Supabase Specialist

---

## 1. System Overview

Celebration Copilot leverages Supabase PostgreSQL as its authoritative cloud datastore. The architecture is designed around four fundamental architectural pillars:
1. **Canonical Schema Single-Source-of-Truth:** The database mirrors the exact domain model (`EventPlan`) without intermediate transformations or loss of precision.
2. **Deterministic Arithmetic:** All budget rollups, remaining balances, and progress metrics are computed by deterministic TypeScript domain logic or verified stored procedures; the AI proposal engine never touches database rows directly.
3. **Optimistic Concurrency via CAS:** High-concurrency event planning avoids race conditions and lost edits through monotonic versioning and stored procedure compare-and-swap checks.
4. **Zero-Trust Multi-Tenancy:** PostgreSQL Row-Level Security (RLS) is forced at the engine level with `(select auth.uid()) = user_id`, guaranteeing cross-tenant isolation even against client manipulation.

---

## 2. Entity-Relationship Model

```mermaid
erDiagram
    AUTH_USERS ||--o{ EVENTS : "owns"

    AUTH_USERS {
        uuid id PK "auth.uid()"
        varchar email
        timestamptz created_at
    }

    EVENTS {
        uuid id PK "gen_random_uuid()"
        uuid user_id FK "auth.users.id (CASCADE)"
        jsonb plan "Canonical EventPlan JSON"
        integer revision "Monotonic CAS Counter (>= 1)"
        timestamptz created_at "UTC timestamp"
        timestamptz updated_at "UTC timestamp"
    }
```

---

## 3. Physical Database Schema

### 3.1 DDL Definition
```sql
-- 1. Events Table
CREATE TABLE IF NOT EXISTS public.events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  plan JSONB NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 2. Performance & Multi-Tenant Lookup Index
CREATE INDEX IF NOT EXISTS idx_events_user_id ON public.events(user_id);
```

### 3.2 Constraints & Validation Invariants
- **`id` (UUID):** Globally unique identifier assigned via `gen_random_uuid()` on creation.
- **`user_id` (UUID):** Non-null foreign key referencing Supabase Auth's `auth.users(id)`. Cascading deletion ensures GDPR/privacy compliance upon account deletion.
- **`revision` (INTEGER):** Strictly positive integer (`CHECK (revision >= 1)`). Incremented by stored procedure `update_event_plan` during every atomic write.
- **`plan` (JSONB):** Complete validated state adhering to `EventPlanSchema`. Stored as binary JSON (`JSONB`) to enable future GIN indexing on milestones, budget items, or vendor categories if needed.

---

## 4. Security & Row-Level Security (RLS) Enforcement

Following the Supabase Postgres Best Practices guide:

### 4.1 Force RLS
```sql
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events FORCE ROW LEVEL SECURITY;
```
Forcing RLS ensures that table owners and subqueries are subjected to policies without exemption.

### 4.2 Optimized RLS Policies
```sql
-- SELECT Policy
CREATE POLICY "Users can only read own events"
ON public.events
FOR SELECT
TO authenticated
USING ((select auth.uid()) = user_id);

-- INSERT Policy
CREATE POLICY "Users can only insert own events"
ON public.events
FOR INSERT
TO authenticated
WITH CHECK ((select auth.uid()) = user_id);

-- UPDATE Policy (USING + WITH CHECK prevents IDOR and ownership hijacking)
CREATE POLICY "Users can only update own events"
ON public.events
FOR UPDATE
TO authenticated
USING ((select auth.uid()) = user_id)
WITH CHECK ((select auth.uid()) = user_id);

-- DELETE Policy
CREATE POLICY "Users can only delete own events"
ON public.events
FOR DELETE
TO authenticated
USING ((select auth.uid()) = user_id);
```

### 4.3 Data API Grants
To expose the table to PostgREST:
```sql
GRANT ALL ON TABLE public.events TO authenticated;
GRANT ALL ON TABLE public.events TO service_role;
```

---

## 5. Concurrency & Mutation Architecture (CAS)

### 5.1 Compare-and-Swap Function
```sql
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
```

### 5.2 Concurrency Flow
1. Client fetches current event: receives `plan` and `revision = N`.
2. User triggers AI change or manual edit: new candidate plan `N+1` is formulated in memory.
3. User clicks "Apply to Plan": client invokes `update_event_plan(eventId, newPlan, N)`.
4. If database revision is still `N`:
   - Row updates: `revision` becomes `N+1`, `updated_at` refreshed, updated row returned.
5. If another client modified the row (`revision` is now `N+1`):
   - Zero rows updated.
   - Client detects `CAS_MISMATCH`, rejects stale write, and prompts user to reload latest plan.

---

## 6. Client Integration & Key Security

- **Server-Side Token Handling:** Authenticated requests pass session cookies to `src/lib/supabase/server.ts`, which uses `createServerClient` with secure cookie getters and setters.
- **Key Resolution:** Supports `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- **Zero Secrets in Client Bundle:** `SUPABASE_SERVICE_ROLE_KEY` is strictly reserved for migration automation and server tasks; never prefixed with `NEXT_PUBLIC_`.
