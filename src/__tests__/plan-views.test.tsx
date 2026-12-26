// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: null }) },
  }),
}));

import PlanPage from '@/app/plan/page';
import { INITIAL_EVENT_PLAN } from '@/lib/mock-data';

describe('/plan section rail', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('renders a desktop rail and a mobile bar that are both hidden in print', () => {
    render(<PlanPage />);

    const rails = screen.getAllByRole('navigation', { name: 'Plan sections' });
    expect(rails).toHaveLength(2);
    for (const rail of rails) {
      expect(rail.className).toContain('print:hidden');
    }
  }, 15000);

  it('opens on Timeline and switches the center view from the rail', () => {
    render(<PlanPage />);
    const [rail] = screen.getAllByRole('navigation', { name: 'Plan sections' });

    expect(within(rail).getByRole('button', { name: 'Timeline' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('button', { name: /Add Milestone/i })).toBeDefined();

    fireEvent.click(within(rail).getByRole('button', { name: 'Invitation' }));

    expect(within(rail).getByRole('button', { name: 'Invitation' }).getAttribute('aria-current')).toBe('page');
    expect(screen.queryByRole('button', { name: /Add Milestone/i })).toBeNull();

    const invitation = screen.getByRole('region', { name: 'Invitation' });
    expect(within(invitation).getByRole('heading', { name: INITIAL_EVENT_PLAN.title })).toBeDefined();
    expect(within(invitation).getByText(`Planned for ${INITIAL_EVENT_PLAN.guestCount} guests`)).toBeDefined();
    expect(within(invitation).queryByText(/RSVP/i)).toBeNull();
  }, 15000);
});
