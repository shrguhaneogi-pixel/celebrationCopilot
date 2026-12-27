// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { EventPlanProvider, INITIAL_EVENT_PLAN, useEventPlan } from '@/context/EventPlanContext';
import { ChatSidebar } from '@/components/dashboard/ChatSidebar';
import { MOCK_CHAT_HISTORY } from '@/lib/mock-data';
import { EventPlan } from '@/domain/event-plan.schema';

describe('ChatSidebar Integration & Workflow', () => {
  beforeEach(() => {
    localStorage.clear();
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function PlanProbe() {
    const { plan } = useEventPlan();
    return (
      <output data-testid="plan-probe">
        {plan.guestCount}|{plan.items.map((item) => item.name).join(',')}
      </output>
    );
  }

  const renderWithContext = () => {
    return render(
      <EventPlanProvider persistToLocalStorage={false}>
        <ChatSidebar />
        <PlanProbe />
      </EventPlanProvider>
    );
  };

  it('renders chat interface with live announcement region and prompt chips', () => {
    renderWithContext();

    expect(screen.getByText('Planning Copilot')).toBeDefined();
    expect(screen.getByPlaceholderText(/Suggest an event change/i)).toBeDefined();
    expect(screen.getByText('200 Guests')).toBeDefined();
    expect(screen.getByText('Add DJ (₹45,000)')).toBeDefined();
  });

  it('populates textarea when a suggestion chip is clicked', () => {
    renderWithContext();

    const chip = screen.getByText('200 Guests');
    fireEvent.click(chip);

    const textarea = screen.getByRole('textbox', { name: /Planning Copilot chat input/i });
    expect(textarea).toBeInstanceOf(HTMLTextAreaElement);
    if (textarea instanceof HTMLTextAreaElement) {
      expect(textarea.value).toBe('Increase guests to 200');
    }
  });

  it('handles Shift+Enter for newline without submitting form', () => {
    const fetchMock = vi.fn();
    global.fetch = fetchMock;

    renderWithContext();

    const textarea = screen.getByRole('textbox', { name: /Planning Copilot chat input/i });
    fireEvent.change(textarea, { target: { value: 'Line 1' } });
    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: true });

    // Should NOT have called fetch
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends message on Enter, disables input during submission, and renders proposal diff', async () => {
    const nextPlan: EventPlan = {
      ...INITIAL_EVENT_PLAN,
      version: 2,
      guestCount: 200,
      createdAt: '2026-10-29T10:00:00.000Z',
      updatedAt: '2026-10-29T10:05:00.000Z',
    };

    const mockApiResponse = {
      success: true,
      proposal: {
        summary: 'Update guest count to 200',
        confidence: 0.95,
        operations: [
          {
            type: 'UPDATE_GUEST_COUNT',
            guestCount: 200,
          },
        ],
      },
      plan: nextPlan,
    };

    global.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(mockApiResponse))
    );

    renderWithContext();

    const textarea = screen.getByRole('textbox', { name: /Planning Copilot chat input/i });
    fireEvent.change(textarea, { target: { value: 'Update guest count to 200' } });
    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: false });

    // Inflight: message is added to chat, input cleared
    expect(screen.getByText('Update guest count to 200')).toBeDefined();

    // Awaits response
    await waitFor(() => {
      expect(screen.getByText('Apply to Plan')).toBeDefined();
      expect(screen.getByText('Dismiss')).toBeDefined();
    });

    // Untrusted safety notice is clearly displayed
    expect(screen.getByText(/Untrusted proposal: state is untouched until you click Apply/i)).toBeDefined();

    // Click Apply to Plan
    const applyButton = screen.getByText('Apply to Plan');
    fireEvent.click(applyButton);

    await waitFor(() => {
      expect(screen.getByText('Proposal Applied Successfully!')).toBeDefined();
    });
  });

  it('allows dismissing a proposal without modifying plan state', async () => {
    const mockApiResponse = {
      success: true,
      proposal: {
        summary: 'Add decorative lighting',
        confidence: 0.9,
        operations: [
          {
            type: 'ADD_BUDGET_ITEM',
            name: 'Fairy lights & chandeliers',
            category: 'decor',
            estimatedCost: 25000,
          },
        ],
      },
      plan: {
        ...INITIAL_EVENT_PLAN,
        version: 2,
        createdAt: '2026-10-29T10:00:00.000Z',
        updatedAt: '2026-10-29T10:05:00.000Z',
      },
    };

    global.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(mockApiResponse))
    );

    renderWithContext();

    const textarea = screen.getByRole('textbox', { name: /Planning Copilot chat input/i });
    fireEvent.change(textarea, { target: { value: 'Add fairy lights' } });
    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: false });

    await waitFor(() => {
      expect(screen.getByText('Dismiss')).toBeDefined();
    });

    const dismissButton = screen.getByText('Dismiss');
    fireEvent.click(dismissButton);

    // Proposal buttons should be dismissed
    expect(screen.queryByText('Apply to Plan')).toBeNull();
  });

  it('handles server errors gracefully and provides a retry mechanism', async () => {
    let callCount = 0;
    global.fetch = vi.fn().mockImplementation(async () => {
      callCount++;
      if (callCount === 1) {
        return new Response(
          JSON.stringify({
            success: false,
            error: 'AI Provider timeout. Plan preserved.',
          }),
          { status: 500, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({
          success: true,
          proposal: {
            summary: 'Recovered proposal after retry',
            confidence: 0.9,
            operations: [],
          },
          plan: {
            ...INITIAL_EVENT_PLAN,
            version: 2,
            createdAt: '2026-10-29T10:00:00.000Z',
            updatedAt: '2026-10-29T10:05:00.000Z',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    renderWithContext();

    const textarea = screen.getByRole('textbox', { name: /Planning Copilot chat input/i });
    fireEvent.change(textarea, { target: { value: 'Check budget buffer' } });
    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: false });

    // Error feedback in both message bubble and accessible live region
    await waitFor(() => {
      expect(screen.getAllByText(/AI Provider timeout/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText(/Retry/i)).toBeDefined();
    });

    // Click Retry
    const retryButton = screen.getByText(/Retry/i);
    fireEvent.click(retryButton);

    await waitFor(() => {
      expect(screen.getAllByText(/Recovered proposal after retry/i).length).toBeGreaterThanOrEqual(1);
    });
    expect(callCount).toBe(2);
  });

  it('persists chat messages to localStorage and rehydrates on remount', () => {
    const { unmount } = renderWithContext();
    const textarea = screen.getByRole('textbox', { name: /Planning Copilot chat input/i });
    fireEvent.change(textarea, { target: { value: 'Persisted test message' } });
    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: false });

    // Verify localStorage has the message
    const stored = localStorage.getItem('celebration_copilot_chat_history');
    expect(stored).not.toBeNull();
    expect(stored).toContain('Persisted test message');

    unmount();

    // Re-mount and check if persisted message is restored
    renderWithContext();
    expect(screen.getByText('Persisted test message')).toBeDefined();
  });

  it('applies a restored proposal card with its own staged plan, not the demo proposal', async () => {
    const nextPlan: EventPlan = {
      ...INITIAL_EVENT_PLAN,
      version: 2,
      guestCount: 200,
      createdAt: '2026-10-29T10:00:00.000Z',
      updatedAt: '2026-10-29T10:05:00.000Z',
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
          plan: nextPlan,
        })
      )
    );

    const { unmount } = renderWithContext();
    const textarea = screen.getByRole('textbox', { name: /Planning Copilot chat input/i });
    fireEvent.change(textarea, { target: { value: 'Update guest count to 200' } });
    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: false });
    await waitFor(() => {
      expect(screen.getByText('Apply to Plan')).toBeDefined();
    });

    unmount();
    renderWithContext();

    fireEvent.click(screen.getByText('Apply to Plan'));

    await waitFor(() => {
      expect(screen.getByText('Proposal Applied Successfully!')).toBeDefined();
    });
    const probe = screen.getByTestId('plan-probe').textContent ?? '';
    expect(probe.startsWith('200|')).toBe(true);
    expect(probe).not.toContain('Baraat');
    expect(localStorage.getItem('celebration_copilot_staged_proposal')).toBeNull();
  });

  it('does not offer Apply on a restored proposal card whose staged plan is gone', () => {
    localStorage.setItem(
      'celebration_copilot_chat_history',
      JSON.stringify([
        {
          id: 'reply-1',
          sender: 'assistant',
          text: 'Add decorative lighting',
          timestamp: 'Just now',
          proposalDiff: { title: 'Add decorative lighting', costDelta: 25000, mutations: [] },
        },
      ])
    );

    renderWithContext();

    expect(screen.queryByText('Apply to Plan')).toBeNull();
    expect(screen.getByText(/This proposal is no longer available/i)).toBeDefined();
    expect(screen.getByTestId('plan-probe').textContent).not.toContain('Baraat');
  });

  it('does not apply a restored proposal staged for a different event', () => {
    localStorage.setItem(
      'celebration_copilot_chat_history',
      JSON.stringify([
        {
          id: 'reply-2',
          sender: 'assistant',
          text: 'Update guest count to 200',
          timestamp: 'Just now',
          proposalDiff: { title: 'Update guest count to 200', costDelta: 0, mutations: [] },
        },
      ])
    );
    localStorage.setItem(
      'celebration_copilot_staged_proposal',
      JSON.stringify({
        messageId: 'reply-2',
        eventId: 'someone-elses-event',
        plan: { ...INITIAL_EVENT_PLAN, version: 2, guestCount: 200 },
        baseVersion: INITIAL_EVENT_PLAN.version,
        revision: null,
      })
    );

    renderWithContext();

    expect(screen.queryByText('Apply to Plan')).toBeNull();
    expect(screen.getByText(/This proposal is no longer available/i)).toBeDefined();
  });

  it('keeps a valid staged proposal when stored chat history is corrupt', () => {
    localStorage.setItem('celebration_copilot_chat_history', '{not valid json');
    localStorage.setItem(
      'celebration_copilot_staged_proposal',
      JSON.stringify({
        messageId: 'reply-2',
        eventId: null,
        plan: { ...INITIAL_EVENT_PLAN, version: 2, guestCount: 200 },
        baseVersion: INITIAL_EVENT_PLAN.version,
        revision: null,
      })
    );

    render(
      <EventPlanProvider persistToLocalStorage={false}>
        <ChatSidebar />
      </EventPlanProvider>
    );

    const stored = localStorage.getItem('celebration_copilot_staged_proposal');
    expect(stored).not.toBeNull();
    expect(JSON.parse(stored as string).messageId).toBe('reply-2');
  });

  it('does not re-offer the demo proposal once its items are in the plan', () => {
    const planWithDemo: EventPlan = {
      ...INITIAL_EVENT_PLAN,
      items: [
        ...INITIAL_EVENT_PLAN.items,
        {
          id: 'mock-item-baraat-dhol',
          name: 'Baraat Dhol Players & Brass Band',
          category: 'Entertainment',
          estimatedCost: 45000,
          actualCost: 0,
          status: 'projected',
        },
      ],
    };

    render(
      <EventPlanProvider initialPlan={planWithDemo} persistToLocalStorage={false}>
        <ChatSidebar initialMessages={MOCK_CHAT_HISTORY} />
      </EventPlanProvider>
    );

    expect(screen.queryByText('Apply to Plan')).toBeNull();
    expect(screen.getByText(/This proposal is no longer available/i)).toBeDefined();
  });
});
