// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';

const push = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
}));

import LandingPage from '@/app/page';

describe('Landing page', () => {
  beforeEach(() => {
    push.mockClear();
  });

  it('routes the prompt to /plan?prompt=... when Plan is clicked', () => {
    render(<LandingPage />);

    fireEvent.change(screen.getByLabelText('Describe your event'), {
      target: { value: 'Garden wedding & reception for 120' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Plan' }));

    expect(push).toHaveBeenCalledWith('/plan?prompt=Garden%20wedding%20%26%20reception%20for%20120');
  });

  it('opens the planner without a prompt param when the input is empty', () => {
    render(<LandingPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Plan' }));

    expect(push).toHaveBeenCalledWith('/plan');
  });

  it('labels preview cards as samples and links to the planner and sign in', () => {
    render(<LandingPage />);

    expect(screen.getAllByText('Sample')).toHaveLength(3);
    expect(screen.getByRole('link', { name: 'Open planner' }).getAttribute('href')).toBe('/plan');
    expect(screen.getByRole('link', { name: 'Sign in' }).getAttribute('href')).toBe('/login');
  });
});
