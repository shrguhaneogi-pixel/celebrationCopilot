'use client';

import React from 'react';
import { LogoMark } from '@/components/brand/Logo';
import { GuestsIcon, ScheduleIcon, VenueIcon } from '@/components/icons';
import { useEventPlan } from '@/context/EventPlanContext';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function formatLongDate(date: string | null): string {
  const match = date?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return 'Date to be announced';
  const [, year, month, day] = match;
  return `${Number(day)} ${MONTHS[Number(month) - 1] ?? month} ${year}`;
}

/** Read-only invitation card derived from the canonical plan. Holds no state of its own. */
export function InvitationPreview() {
  const { plan } = useEventPlan();

  return (
    <section aria-labelledby="invitation-heading" className="space-y-6">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="invitation-heading" className="font-display text-2xl">
          Invitation
        </h2>
        <p className="text-xs text-muted-foreground">Preview. Edit event details to update.</p>
      </div>

      <div className="rounded-card border border-border bg-card p-4 sm:p-10">
        <article className="mx-auto max-w-md rounded-xl border border-border bg-background px-6 py-12 text-center sm:px-12 sm:py-16">
          <LogoMark size={36} className="mx-auto" />
          <p className="mt-8 text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
            You are invited to
          </p>
          <h3 className="font-display mt-4 text-3xl leading-tight text-balance break-words sm:text-4xl">
            {plan.title}
          </h3>
          <p className="mt-3 text-sm capitalize text-muted-foreground">{plan.eventType}</p>
          <div aria-hidden="true" className="mx-auto mt-8 h-px w-14 bg-sunset" />
          <dl className="mt-8 space-y-4 text-sm">
            <div className="flex items-center justify-center gap-2.5">
              <dt>
                <ScheduleIcon size={18} />
                <span className="sr-only">Date</span>
              </dt>
              <dd>{formatLongDate(plan.eventDate)}</dd>
            </div>
            <div className="flex items-center justify-center gap-2.5">
              <dt>
                <VenueIcon size={18} />
                <span className="sr-only">Location</span>
              </dt>
              <dd className="break-words">{plan.location || 'Location to be announced'}</dd>
            </div>
            <div className="flex items-center justify-center gap-2.5">
              <dt>
                <GuestsIcon size={18} />
                <span className="sr-only">Planned guest count</span>
              </dt>
              <dd>Planned for {plan.guestCount} guests</dd>
            </div>
          </dl>
        </article>
      </div>
    </section>
  );
}
