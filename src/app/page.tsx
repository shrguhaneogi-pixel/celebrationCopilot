'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Logo } from '@/components/brand/Logo';
import { Button } from '@/components/ui/button';
import { BudgetIcon, CopilotIcon, InvitesIcon, TimelineIcon } from '@/components/icons';

const SAMPLE_MILESTONES = [
  { label: 'Book the venue', when: '90 days before', done: true },
  { label: 'Confirm catering menu', when: '45 days before', done: true },
  { label: 'Send invitations', when: '30 days before', done: false },
];

const SAMPLE_BUDGET = [
  { label: 'Venue', share: 42 },
  { label: 'Catering', share: 31 },
  { label: 'Music', share: 12 },
];

function SampleCard({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <li className="rounded-card border border-border bg-card p-6 text-left">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-2.5 text-sm font-medium">
          {icon}
          {title}
        </span>
        <span className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Sample</span>
      </div>
      <div className="mt-6">{children}</div>
    </li>
  );
}

export default function LandingPage() {
  const router = useRouter();
  const [prompt, setPrompt] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = prompt.trim();
    router.push(trimmed ? `/plan?prompt=${encodeURIComponent(trimmed)}` : '/plan');
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="mx-auto flex h-20 w-full max-w-6xl items-center justify-between px-5 sm:px-8">
        <Link href="/" aria-label="Celebration Copilot home" className="rounded-md">
          <Logo />
        </Link>
        <nav aria-label="Primary" className="flex items-center gap-1 text-sm">
          <Link href="/login" className="whitespace-nowrap rounded-full px-4 py-2 text-muted-foreground transition-colors hover:text-foreground">
            Sign in
          </Link>
          <Link
            href="/plan"
            className="hidden whitespace-nowrap rounded-full border border-border bg-card px-4 py-2 font-medium sm:inline-flex transition-colors hover:bg-muted"
          >
            Open planner
          </Link>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-5 sm:px-8">
        <section className="mx-auto max-w-3xl pt-14 pb-16 text-center sm:pt-20 sm:pb-20">
          <h1 className="font-display text-[2.6rem] leading-[1.08] font-medium text-balance sm:text-6xl lg:text-7xl">
            Plan celebrations, effortlessly.
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-muted-foreground sm:max-w-none sm:text-lg sm:whitespace-nowrap">
            Describe the event. Get a budget, timeline, and vendor list you can edit.
          </p>

          <form
            action="/plan"
            method="get"
            onSubmit={handleSubmit}
            className="mx-auto mt-10 flex max-w-2xl items-center gap-2 rounded-full border border-border bg-card p-1.5 pl-5 transition-shadow focus-within:shadow-sunset focus-within:border-ink/30 sm:mt-12"
          >
            <label htmlFor="landing-prompt" className="sr-only">
              Describe your event
            </label>
            <input
              id="landing-prompt"
              name="prompt"
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              maxLength={500}
              autoComplete="off"
              placeholder="Describe your event..."
              className="h-11 min-w-0 flex-1 bg-transparent text-[15px] placeholder:text-muted-foreground focus:outline-none"
            />
            <Button type="submit" variant="sunset" size="lg" className="shrink-0 px-5 sm:px-7">
              <CopilotIcon size={18} />
              Plan
            </Button>
          </form>
        </section>

        <ul aria-label="Sample plan previews" className="grid gap-5 pb-24 md:grid-cols-3">
          <SampleCard icon={<TimelineIcon />} title="Timeline">
            <ol className="space-y-4">
              {SAMPLE_MILESTONES.map((m) => (
                <li key={m.label} className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${m.done ? 'bg-sunset' : 'border border-ink/40'}`}
                  />
                  <span>
                    <span className="block text-sm">{m.label}</span>
                    <span className="block text-xs text-muted-foreground">{m.when}</span>
                  </span>
                </li>
              ))}
            </ol>
          </SampleCard>

          <SampleCard icon={<BudgetIcon />} title="Budget">
            <dl className="space-y-4">
              {SAMPLE_BUDGET.map((b) => (
                <div key={b.label}>
                  <div className="flex justify-between text-sm">
                    <dt>{b.label}</dt>
                    <dd className="tabular-nums text-muted-foreground">{b.share}%</dd>
                  </div>
                  <div aria-hidden="true" className="mt-2 h-1 rounded-full bg-muted">
                    <div className="h-full rounded-full bg-sunset" style={{ width: `${b.share}%` }} />
                  </div>
                </div>
              ))}
            </dl>
          </SampleCard>

          <SampleCard icon={<InvitesIcon />} title="Invitation">
            <div className="rounded-xl border border-border bg-background px-5 py-7 text-center">
              <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Together with their families</p>
              <p className="font-display mt-3 text-2xl">Maya &amp; Arjun</p>
              <div aria-hidden="true" className="mx-auto mt-4 h-px w-10 bg-sunset" />
              <p className="mt-4 text-xs text-muted-foreground">18 October, Udaipur</p>
            </div>
          </SampleCard>
        </ul>
      </main>
    </div>
  );
}
