// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { EventPlanProvider, useEventPlan, INITIAL_EVENT_PLAN } from '@/context/EventPlanContext';
import { ChatSidebar } from '@/components/dashboard/ChatSidebar';
import { EventPlan } from '@/domain/event-plan.schema';

const mockRpc = vi.fn().mockResolvedValue({ data: [{ id: 'mock-id' }], error: null });
const mockGetUser = vi.fn().mockResolvedValue({ data: { user: null }, error: null });
const mockMaybeSingle = vi.fn().mockResolvedValue({ data: null, error: null });

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    auth: {
      getUser: mockGetUser,
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          order: () => ({
            limit: () => ({
              maybeSingle: mockMaybeSingle,
            }),
          }),
        }),
      }),
    }),
    rpc: mockRpc,
  }),
}));

function PlanProbe() {
  const { plan, error } = useEventPlan();
  return (
    <>
      <output data-testid="plan-probe">{`${plan.guestCount}|${plan.version}`}</output>
      {error && <div role="alert">{error}</div>}
    </>
  );
}

describe('CAS conflict recovery for proposal applies', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
    mockRpc.mockResolvedValue({ data: [{ id: 'mock-id' }], error: null });
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });
    mockMaybeSingle.mockResolvedValue({ data: null, error: null });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('keeps the remote edit, syncs localStorage, and leaves the proposal re-applicable after a conflict', async () => {
    // The "other tab" saved first: server is ahead with its own plan at revision 2
    const serverPlan: EventPlan = {
      ...INITIAL_EVENT_PLAN,
      version: 3,
      guestCount: 999,
      updatedAt: new Date().toISOString(),
    };
    mockGetUser.mockResolvedValue({ data: { user: { id: 'usr-1', email: 'a@b.c' } }, error: null });
    mockMaybeSingle.mockResolvedValue({
      data: { id: 'evt-cloud', plan: serverPlan, revision: 2 },
      error: null,
    });
    // The apply write loses the CAS race: zero rows returned
    mockRpc.mockResolvedValue({ data: [], error: null });

    const proposalPlan: EventPlan = {
      ...INITIAL_EVENT_PLAN,
      version: 4,
      guestCount: 200,
      updatedAt: new Date().toISOString(),
    };
    global.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          proposal: {
            summary: 'Update guest count to 200',
            confidence: 0.95,
            operations: [{ type: 'UPDATE_GUEST_COUNT', guestCount: 200 }],
          },
          plan: proposalPlan,
        })
      )
    );

    render(
      <EventPlanProvider initialEventId="evt-cloud" initialRevision={1}>
        <ChatSidebar />
        <PlanProbe />
      </EventPlanProvider>
    );

    // Wait for the initial server-state adoption before generating a proposal
    await waitFor(() => {
      expect(screen.getByTestId('plan-probe').textContent).toBe('999|3');
    });

    // Generate a proposal
    const textarea = screen.getByRole('textbox', { name: /Planning Copilot chat input/i });
    fireEvent.change(textarea, { target: { value: 'Update guest count to 200' } });
    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: false });
    await waitFor(() => {
      expect(screen.getByText('Apply to Plan')).toBeDefined();
    });

    fireEvent.click(screen.getByText('Apply to Plan'));

    // The conflicted write is rolled back and the server's plan adopted
    await waitFor(() => {
      expect(screen.getByTestId('plan-probe').textContent).toBe('999|3');
    });

    // localStorage matches the adopted server state, not the stale proposal
    const stored = localStorage.getItem('celebration_copilot_event_plan');
    expect(stored).not.toBeNull();
    const storedPlan = JSON.parse(stored as string);
    expect(storedPlan.guestCount).toBe(999);
    expect(storedPlan.version).toBe(3);

    // A non-blocking conflict banner is shown
    await waitFor(() => {
      expect(screen.getByText(/updated in another tab or device/i)).toBeDefined();
    });

    // The proposal card is not marked applied and can be applied again
    expect(screen.queryByText('Proposal Applied Successfully!')).toBeNull();
    expect(screen.getByText('Apply to Plan')).toBeDefined();

    // Re-applying after the refresh applies the proposal onto the adopted plan
    mockRpc.mockResolvedValue({ data: [{ id: 'evt-cloud', revision: 3 }], error: null });
    fireEvent.click(screen.getByText('Apply to Plan'));
    await waitFor(() => {
      expect(screen.getByTestId('plan-probe').textContent).toBe('200|4');
    });
    expect(screen.getByText('Proposal Applied Successfully!')).toBeDefined();
  });
});
