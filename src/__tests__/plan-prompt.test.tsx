// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';

let query = '';

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(query),
}));

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: null }) },
  }),
}));

import PlanPage from '@/app/plan/page';
import { ChatSidebar } from '@/components/dashboard/ChatSidebar';
import { INITIAL_EVENT_PLAN } from '@/lib/mock-data';

describe('/plan prompt hand-off', () => {
  beforeEach(() => {
    localStorage.clear();
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
    query = '';
    window.history.replaceState(null, '', '/plan');
  });

  it('pre-fills the Copilot input from ?prompt= without calling the planner API, then clears the param', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    query = 'prompt=Add%20a%20jazz%20trio';
    window.history.replaceState(null, '', `/plan?${query}`);

    render(<PlanPage />);

    const input = screen.getByRole('textbox', { name: /Planning Copilot chat input/i });
    await waitFor(() => expect(input).toHaveProperty('value', 'Add a jazz trio'));

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(window.location.search).toBe('');
    expect(window.location.pathname).toBe('/plan');
    vi.unstubAllGlobals();
  }, 15000);

  it('leaves the input empty when there is no prompt param', () => {
    render(<PlanPage />);

    expect(screen.getByRole('textbox', { name: /Planning Copilot chat input/i })).toHaveProperty('value', '');
  }, 15000);
});

describe('legacy persisted chat errors', () => {
  beforeEach(() => {
    localStorage.clear();
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  it('strips the legacy warning glyph and still renders the message as an error', () => {
    localStorage.setItem(
      'celebration_copilot_chat_history',
      JSON.stringify([
        { id: 'old-1', sender: 'assistant', text: '\u26A0\uFE0F Rate limit reached. Your plan was preserved.', timestamp: 'Just now' },
      ])
    );

    render(<ChatSidebar currentPlan={INITIAL_EVENT_PLAN} />);

    const message = screen.getByText('Rate limit reached. Your plan was preserved.');
    expect(message.textContent).not.toMatch(/\u26A0/);
    expect(message.closest('[data-error="true"]')).not.toBeNull();
  });

  it('leaves user messages that start with a warning glyph untouched', () => {
    const text = '\u26A0\uFE0F Budget is tight, cut the DJ';
    localStorage.setItem(
      'celebration_copilot_chat_history',
      JSON.stringify([{ id: 'user-1', sender: 'user', text, timestamp: 'Just now' }])
    );

    render(<ChatSidebar currentPlan={INITIAL_EVENT_PLAN} />);

    const message = screen.getByText(text);
    expect(message.closest('[data-error="true"]')).toBeNull();
  });
});
