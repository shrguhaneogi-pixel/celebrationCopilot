// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import React, { StrictMode } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { EventPlanProvider, useEventPlan } from '@/context/EventPlanContext';
import { EventPlan } from '@/domain/event-plan.schema';

const plan: EventPlan = {
  id: 'persist-plan',
  version: 1,
  title: 'Garden Reception',
  eventType: 'Reception',
  eventDate: '2026-12-15',
  timezone: 'Asia/Kolkata',
  location: 'Rose Garden',
  guestCount: 150,
  currency: 'INR',
  totalCap: 500000,
  items: [],
  milestones: [],
  vendors: [],
};

function Probe() {
  const { plan: current, dispatchMutation } = useEventPlan();
  return (
    <>
      <output data-testid="location">{current.location}</output>
      <button type="button" onClick={() => dispatchMutation({ type: 'SET_DETAILS', location: 'Lake Pavilion' })}>
        move to lake
      </button>
    </>
  );
}

describe('EventPlan localStorage persistence', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('restores a stored plan across a remount under StrictMode without losing edits', () => {
    const first = render(
      <StrictMode>
        <EventPlanProvider initialPlan={plan}>
          <Probe />
        </EventPlanProvider>
      </StrictMode>
    );

    fireEvent.click(screen.getByText('move to lake'));
    expect(screen.getByTestId('location').textContent).toBe('Lake Pavilion');
    first.unmount();

    render(
      <StrictMode>
        <EventPlanProvider initialPlan={plan}>
          <Probe />
        </EventPlanProvider>
      </StrictMode>
    );

    expect(screen.getByTestId('location').textContent).toBe('Lake Pavilion');
    const stored = localStorage.getItem('celebration_copilot_event_plan');
    expect(stored).not.toBeNull();
    expect(JSON.parse(stored as string).location).toBe('Lake Pavilion');
  });
});
