# Database Discovery & Contract Analysis

**Project:** Celebration Copilot: The Reactive AI Event Architect
**Challenge:** PromptWars Virtual â€” Main Challenge 05: Celebration & Event Planner
**Investigation Date:** November 22, 2026
**Target Supabase Project:** `vulmczkxkstflljmyvlt` (`https://vulmczkxkstflljmyvlt.supabase.co`)

---

## 1. Executive Summary

Celebration Copilot is a local-first, cloud-synchronized AI event architecture engine built with Next.js 15 (App Router), React 19, TypeScript, and Supabase. The database layer serves as the authoritative, tamper-proof state repository for user event plans, ensuring strict multi-tenant isolation, atomic compare-and-swap (CAS) concurrency management, and zero floating-point financial drift.

This document records the complete reverse-engineered database discovery from the codebase, verifying data contracts, schema constraints, RPC functions, and authentication dependencies.

---

## 2. Discovered Data Contracts & Schema Specification

### 2.1 The Canonical `EventPlan` Entity
The application maintains a single canonical event plan model defined in `src/domain/event-plan.schema.ts` and validated by Zod (`EventPlanSchema`). The database persists this state inside `public.events.plan` as structured `JSONB`.

```typescript
interface EventPlan {
  id: string;                      // UUID matching public.events.id
  title: string;                   // Event name / celebration title
  eventDate: string | null;        // ISO 8601 date string
  location: string;                // Venue or geographic location
  totalCap: number;                // Integer cents/units budget cap
  currency: string;                // ISO 4217 currency code (e.g., 'USD', 'INR')
  budgetItems: BudgetItem[];       // Line-item budget allocations
  milestones: Milestone[];         // Critical timeline checkpoints
  vendors: Vendor[];               // Vendor contracts & deliverables
  version: number;                 // Positive integer revision number
  createdAt: string;               // ISO 8601 creation timestamp
  updatedAt: string;               // ISO 8601 modification timestamp
}
```

### 2.2 Table Definition: `public.events`
Located in `supabase/migrations/0001_init.sql`:

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Authoritative event identifier |
| `user_id` | `UUID` | `NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` | Owner user ID tied to Supabase Auth |
| `plan` | `JSONB` | `NOT NULL` | Canonical `EventPlan` payload |
| `revision` | `INTEGER` | `NOT NULL DEFAULT 1 CHECK (revision >= 1)` | Monotonic revision counter for CAS |
| `created_at` | `TIMESTAMPTZ`| `NOT NULL DEFAULT timezone('utc'::text, now())` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ`| `NOT NULL DEFAULT timezone('utc'::text, now())` | Last updated timestamp |

### 2.3 Indexes & Performance Optimization
- **Owner Lookup Index:**
  ```sql
  CREATE INDEX IF NOT EXISTS idx_events_user_id ON public.events(user_id);
  ```
  Essential for multi-tenant isolation queries (`WHERE user_id = auth.uid()`) and RLS policy subqueries, preventing sequential scans.

---

## 3. Row-Level Security (RLS) Analysis

Strict adherence to **Supabase Postgres Best Practices** (January 2026):
1. RLS is both enabled and forced:
   ```sql
   ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
   ALTER TABLE public.events FORCE ROW LEVEL SECURITY;
   ```
2. Deprecated `auth.role() = 'authenticated'` is forbidden. All policies use explicit target roles: `TO authenticated`.
3. To prevent per-row re-evaluation of JWT claims during bulk scans, `(select auth.uid())` is used instead of bare `auth.uid()`.
4. `UPDATE` policies define **both** `USING` and `WITH CHECK` clauses to prevent cross-tenant ID reassignment (BOLA/IDOR prevention).

### Policy Matrix:
| Operation | Policy Name | Role | Expression |
| :--- | :--- | :--- | :--- |
| `SELECT` | `Users can only read own events` | `authenticated` | `USING ((select auth.uid()) = user_id)` |
| `INSERT` | `Users can only insert own events` | `authenticated` | `WITH CHECK ((select auth.uid()) = user_id)` |
| `UPDATE` | `Users can only update own events` | `authenticated` | `USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id)` |
| `DELETE` | `Users can only delete own events` | `authenticated` | `USING ((select auth.uid()) = user_id)` |

---

## 4. Concurrency Control: Stored Procedure `update_event_plan`

To prevent lost updates, race conditions, and split-brain states when multiple tabs or devices edit an event simultaneously, updates must go through an atomic Compare-And-Swap (CAS) function:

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

**Key Security Properties:**
- `SECURITY INVOKER`: Enforces caller privileges and ensures `(select auth.uid())` resolves to the authentic JWT identity.
- Evaluates `revision = p_expected_version`. If revision differs, zero rows are updated and the client receives a `CAS_MISMATCH` signal.

---

## 5. Dual-Mode Application Contracts

The application supports **Dual-Mode Execution**:
1. **Unauthenticated / Guest Mode:**
   - Active for evaluators, initial visits, or offline planning.
   - Operates in-memory and persists to browser `localStorage` under `celebration_copilot_chat_history` and `celebration_copilot_plan`.
   - Never calls authenticated-only database routes.
   - Endpoint `POST /api/planner` generates proposals against `currentPlan || INITIAL_EVENT_PLAN` without 401 blocker errors.
2. **Authenticated Cloud-Synced Mode:**
   - Active when user signs in via Supabase Auth (`/login`).
   - Server-side calls verify `auth.uid()` through `@supabase/ssr`.
   - Database reads and writes execute via `src/lib/supabase/events.ts` (`getOrCreateUserEvent`, `persistEventAtomic`).
   - Plan is backed up and synchronized with PostgreSQL.

---

## 6. Environment Configuration & Key Aliasing

The codebase supports modern Supabase publishable keys alongside legacy anon keys:
- `NEXT_PUBLIC_SUPABASE_URL`: Project URL (`https://vulmczkxkstflljmyvlt.supabase.co`)
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: `sb_publishable_sa6uBT6kP-_hAtaUUuHSgQ_f1XG9LqP`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Supported as fallback alias.
