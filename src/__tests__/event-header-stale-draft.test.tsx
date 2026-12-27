// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { EventHeader } from '@/components/dashboard/EventHeader';
import { EventPlanProvider, useEventPlan } from '@/context/EventPlanContext';
import { EventPlan } from '@/domain/event-plan.schema';

const plan: EventPlan = {
  id: 'stale-draft-plan',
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

function CopilotChange() {
  const { plan: current, dispatchMutation } = useEventPlan();
  return (
    <>
      <button type="button" onClick={() => dispatchMutation({ type: 'UPDATE_GUEST_COUNT', guestCount: 200 })}>
        Copilot sets 200 guests
      </button>
      <output data-testid="plan-state">
        {current.guestCount}|{current.location}
      </output>
    </>
  );
}

function renderHeader() {
  render(
    <EventPlanProvider initialPlan={plan} persistToLocalStorage={false}>
      <EventHeader />
      <CopilotChange />
    </EventPlanProvider>
  );
  fireEvent.click(screen.getByRole('button', { name: /Edit event details/i }));
}

function guestInput(): HTMLInputElement {
  const input = screen.getByLabelText('Guest Count');
  if (!(input instanceof HTMLInputElement)) throw new Error('Guest Count input missing');
  return input;
}

describe('EventHeader edit form with concurrent plan changes', () => {
  it('refreshes untouched fields and keeps the outside change when saving', () => {
    renderHeader();
    fireEvent.change(screen.getByLabelText('Location / Venue'), { target: { value: 'Lake Pavilion' } });

    fireEvent.click(screen.getByText('Copilot sets 200 guests'));

    expect(guestInput().value).toBe('200');
    expect(screen.queryByText(/changed while you were editing/i)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));
    expect(screen.getByTestId('plan-state').textContent).toBe('200|Lake Pavilion');
  });

  it('blocks saving a conflicting edit until the user picks the latest value', () => {
    renderHeader();
    fireEvent.change(guestInput(), { target: { value: '300' } });

    fireEvent.click(screen.getByText('Copilot sets 200 guests'));

    expect(screen.getByRole('alert').textContent).toMatch(/guest count changed while you were editing/i);
    const save = screen.getByRole('button', { name: /Save Changes/i });
    expect(save).toHaveProperty('disabled', true);

    fireEvent.click(screen.getByRole('button', { name: /Use latest values/i }));
    expect(guestInput().value).toBe('200');

    fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));
    expect(screen.getByTestId('plan-state').textContent).toBe('200|Rose Garden');
  });

  it('saves the user value after they choose to keep their edit', () => {
    renderHeader();
    fireEvent.change(guestInput(), { target: { value: '300' } });

    fireEvent.click(screen.getByText('Copilot sets 200 guests'));
    fireEvent.click(screen.getByRole('button', { name: /Keep my edits/i }));

    expect(guestInput().value).toBe('300');
    fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));
    expect(screen.getByTestId('plan-state').textContent).toBe('300|Rose Garden');
  });

  it('does not report a conflict when the outside change matches the edit', () => {
    renderHeader();
    fireEvent.change(guestInput(), { target: { value: '200' } });
    fireEvent.change(screen.getByLabelText('Location / Venue'), { target: { value: 'Lake Pavilion' } });

    fireEvent.click(screen.getByText('Copilot sets 200 guests'));

    expect(screen.queryByText(/changed while you were editing/i)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));
    expect(screen.getByTestId('plan-state').textContent).toBe('200|Lake Pavilion');
  });
});
