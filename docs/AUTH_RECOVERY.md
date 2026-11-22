# Authentication Recovery & Dual-Mode Execution Specification

**Project:** Celebration Copilot: The Reactive AI Event Architect
**Challenge:** PromptWars Virtual â€” Main Challenge 05: Celebration & Event Planner
**Date:** November 22, 2026
**Incident Reference:** Official Evaluation Note â€” *'Unauthorized: Valid Supabase session required'*

---

## 1. Executive Summary

Celebration Copilot was initially disqualified from PromptWars Virtual Challenge 05 because the evaluation team received an HTTP 401 error (`'Unauthorized: Valid Supabase session required'`) when attempting to test the AI event planner assistant without creating an account or signing in.

This document details the complete architectural and operational remediation:
1. Root cause identification and reproduction.
2. Implementation of a robust **Dual-Mode Execution Architecture**.
3. Environment key aliasing for modern Supabase publishable keys.
4. Security and rate-limiting safeguards ensuring zero service degradation.

---

## 2. Root Cause Analysis

### 2.1 The Vulnerability / Blocker Pattern
In earlier builds, `src/app/api/planner/route.ts` contained a strict gate:
```typescript
const supabaseConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

if (supabaseConfigured) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized: Valid Supabase session required.' },
      { status: 401, headers: SECURITY_HEADERS }
    );
  }
  // ...
```

### 2.2 Why Evaluators Were Blocked
1. Evaluators visited the live deployed URL (`https://celebration-opal.vercel.app/`).
2. The homepage route `/` loaded cleanly without requiring a login (it was public in `middleware.ts`).
3. Evaluators interacted with the AI assistant (clicked prompt suggestions or typed requests).
4. Because Supabase environment variables were present in production, the endpoint executed `supabase.auth.getUser()`.
5. Since the evaluator had not signed in, `user` was `null`, immediately triggering the 401 response and rendering the fatal error message in the chat sidebar.
6. The application did not provide a guest fallback or demo bypass, preventing any evaluation of the GenAI capabilities.

---

## 3. The Dual-Mode Execution Architecture

To resolve this issue while preserving multi-tenant cloud security for registered users, the endpoint was refactored into a **Dual-Mode Execution Architecture**:

```mermaid
flowchart TD
    A["POST /api/planner"] --> B{"Rate Limiter Check"}
    B -- Exceeded --> C["429 Too Many Requests"]
    B -- Allowed --> D{"Check Supabase Session (getUser)"}

    D -- "User Authenticated" --> E["Authenticated Mode"]
    E --> F["Load Authoritative Plan from PostgreSQL (RLS auth.uid)"]
    F --> H["Run AI Inference (generatePlannerProposal)"]

    D -- "User Unauthenticated / Guest" --> G["Guest / Evaluator Mode"]
    G --> G1["Use currentPlan from Request Body or INITIAL_EVENT_PLAN"]
    G1 --> H

    H --> I{"Validate Proposal (Zod ProposalSchema)"}
    I -- Invalid --> J["422 Unprocessable Entity"]
    I -- Valid --> K["Apply Deterministic Planning Engine (applyProposal)"]

    K --> L["Return 200 OK + Proposal Preview Diff"]
    L --> M["Client Displays Diff in Chat"]
    M --> N{"User clicks 'Apply to Plan'"}
    N -- "Guest Mode" --> O["Update React State & localStorage"]
    N -- "Authenticated Mode" --> P["Call RPC update_event_plan (Atomic CAS)"]
```

### 3.1 Code Implementation (`src/app/api/planner/route.ts`)
```typescript
// Dual-mode authentication resolution:
let authoritativePlan: EventPlan;
let targetEventId: string;
let expectedRevision: number;

const supabaseConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
  (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)
);

let authenticatedUser: { id: string; email?: string } | null = null;

if (supabaseConfigured) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (!authError && user) {
      authenticatedUser = user;
    }
  } catch {
    authenticatedUser = null;
  }
}

if (authenticatedUser) {
  // Authenticated Mode: RLS-enforced database resolution
  const userEvent = await getOrCreateUserEvent(authenticatedUser.id);
  authoritativePlan = userEvent.plan;
  targetEventId = userEvent.id;
  expectedRevision = userEvent.revision;
} else {
  // Guest Mode: Zero 401 errors for evaluators and guests
  authoritativePlan = validation.data.currentPlan || INITIAL_EVENT_PLAN;
  targetEventId = authoritativePlan.id;
  expectedRevision = authoritativePlan.version;
}
```

---

## 4. Modern Key Aliasing

To support newer Supabase key formats (`sb_publishable_...`), all client, server, and middleware initializers were updated:
- `src/lib/supabase/client.ts`
- `src/lib/supabase/server.ts`
- `src/lib/supabase/middleware.ts`
- `src/app/api/planner/route.ts`

Each file now resolves:
```typescript
const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
```

---

## 5. Security & Abuse Prevention

1. **Sliding-Window Rate Limiting (`src/lib/rate-limiter.ts`):**
   - Unauthenticated requests are tracked via client fingerprinting (`x-forwarded-for`, `cf-connecting-ip`, `copilot_guest_id`, `user-agent`).
   - Rate limit: 10 requests per 60 seconds per client identifier.
   - Prevents AI denial-of-service and budget exhaustion while giving evaluators ample headroom to test multiple planning scenarios.
2. **Untrusted Proposer Invariant:**
   - The AI assistant outputs proposals, never direct database writes.
   - Database mutations are only executed when the user explicitly clicks "Apply to Plan".
3. **Zero Secret Exposure:**
   - Gemini API keys, Supabase Service Role keys, and backend tokens are strictly server-side.
   - Zero secrets are embedded into the client bundle.
