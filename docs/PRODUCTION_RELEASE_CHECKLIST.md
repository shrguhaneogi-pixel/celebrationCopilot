# Production Release & Evaluator Verification Checklist

**Project:** Celebration Copilot: The Reactive AI Event Architect
**Deployment Platform:** Vercel (`https://celebration-opal.vercel.app/`)
**Database Host:** Supabase (`https://vulmczkxkstflljmyvlt.supabase.co`)
**Target Event:** PromptWars Virtual â€” Main Challenge 05: Celebration & Event Planner
**Date:** November 22, 2026

---

## 1. Automated Quality Gates

Every release must pass all four automated gates prior to staging or deployment:

- [x] **Gate 1: Vitest Unit & Integration Suites**
  - Command: `npm test`
  - Requirement: 100% test pass rate across all 16 suites (186/186 tests).
  - Status: **PASSED (186/186)**

- [x] **Gate 2: Strict TypeScript Compilation**
  - Command: `npm run typecheck` (`tsc --noEmit`)
  - Requirement: 0 type errors, 0 `any` assertions.
  - Status: **PASSED (0 errors)**

- [x] **Gate 3: Production Next.js Webpack Build**
  - Command: `npm run build` (`next build --webpack`)
  - Requirement: Clean static generation of `/`, `/login`, `/dashboard`, and dynamic route `/api/planner`.
  - Status: **PASSED**

- [x] **Gate 4: Tracked Repository Size Guard**
  - Command: `git ls-files | ...` (or `./scripts/check-size.sh`)
  - Requirement: Tracked files strictly under 5.0 MB (organizer cap: 10.0 MB).
  - Status: **PASSED (833,924 bytes / 0.84 MB â€” 15.9% of limit)**

---

## 2. Security & Secret Hygiene Checklist

- [x] **No Secrets in Client Bundle:**
  - Verified no backend secrets (`GOOGLE_GENERATIVE_AI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) are prefixed with `NEXT_PUBLIC_`.
  - Audited `src/lib/supabase/client.ts`: only consumes `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- [x] **Git Cleanliness:**
  - `.env`, `.env.local`, `.env.production` strictly excluded in `.gitignore`.
  - No secret keys committed to git history.
- [x] **PostgreSQL Row-Level Security:**
  - Forced RLS on `public.events` with `(select auth.uid()) = user_id`.
  - Non-reassignable ownership on updates (`USING` and `WITH CHECK`).

---

## 3. Vercel Environment Configuration

Ensure the following variables are configured in the Vercel Project Settings:

| Environment Variable | Required For | Visibility | Value / Format |
| :--- | :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Client & Server SSR | Public (Browser) | `https://vulmczkxkstflljmyvlt.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Client & Server SSR | Public (Browser) | `sb_publishable_sa6uBT6kP-_hAtaUUuHSgQ_f1XG9LqP` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Client & Server SSR (Fallback) | Public (Browser) | `sb_publishable_sa6uBT6kP-_hAtaUUuHSgQ_f1XG9LqP` |
| `GOOGLE_GENERATIVE_AI_API_KEY` | AI Proposal Generation | Server-Only (Secret) | Server API Key |

---

## 4. Evaluator Smoke Test Protocol (Live Production Verification)

Follow these steps to replicate the exact evaluator journey:

1. **Step 1: Open Incognito Browser Window**
   - Navigate to: `https://celebration-opal.vercel.app/`
   - Verify: The page loads immediately. The header displays the **`Local Mode â€¢ v1`** badge and an accessible **`Sign In`** link. No login modal or 401 error blocks the screen.

2. **Step 2: Submit an AI Planning Request**
   - In the right-hand Chat Sidebar, click one of the suggestion chips (e.g., *"Add a DJ under $1,200"*) or type:
     `"We need a vegan catering service with $3,000 budget and add a menu tasting milestone."`
   - Press **Enter** or click **Send**.
   - Verify: A proposal preview card appears in the chat stream with positive and negative diffs. **Zero 401 errors are encountered.**

3. **Step 3: Review and Apply Proposal**
   - Click **"Apply to Plan"**.
   - Verify: The Budget Tracker updates its line items, the remaining budget recalculates deterministically, and the Timeline Tracker displays the new milestone.

4. **Step 4: Reload & Persistence Test**
   - Refresh the browser page (`Ctrl + R` / `Cmd + R`).
   - Verify: The plan retains the applied changes and the chat conversation history is preserved from `localStorage`.
