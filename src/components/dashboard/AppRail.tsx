'use client';

import React from 'react';
import Link from 'next/link';
import { LogoMark } from '@/components/brand/Logo';
import { BudgetIcon, IconComponent, InvitesIcon, TimelineIcon, VendorsIcon } from '@/components/icons';
import { cn } from '@/lib/utils';

export type PlanView = 'timeline' | 'budget' | 'vendors' | 'invitation';

const VIEWS: ReadonlyArray<{ id: PlanView; label: string; Icon: IconComponent }> = [
  { id: 'timeline', label: 'Timeline', Icon: TimelineIcon },
  { id: 'budget', label: 'Budget', Icon: BudgetIcon },
  { id: 'vendors', label: 'Vendors', Icon: VendorsIcon },
  { id: 'invitation', label: 'Invitation', Icon: InvitesIcon },
];

interface AppRailProps {
  active: PlanView;
  onSelect: (view: PlanView) => void;
}

function RailItems({ active, onSelect, compact }: AppRailProps & { compact: boolean }) {
  return VIEWS.map(({ id, label, Icon }) => {
    const selected = active === id;
    return (
      <li key={id} className={compact ? 'flex-1' : undefined}>
        <button
          type="button"
          aria-current={selected ? 'page' : undefined}
          onClick={() => onSelect(id)}
          className={cn(
            'group flex w-full cursor-pointer flex-col items-center gap-1 rounded-xl text-[10px] font-medium tracking-wide transition-colors',
            compact ? 'py-2' : 'py-2.5',
            selected ? 'text-ink' : 'text-ink/70 hover:text-ink'
          )}
        >
          <span
            className={cn(
              'flex h-9 w-9 items-center justify-center rounded-full transition-colors',
              selected ? 'bg-ink text-canvas' : 'group-hover:bg-muted'
            )}
          >
            <Icon size={20} />
          </span>
          {label}
        </button>
      </li>
    );
  });
}

export function AppRail({ active, onSelect }: AppRailProps) {
  return (
    <>
      <nav
        aria-label="Plan sections"
        className="fixed inset-y-0 left-0 z-30 hidden w-[76px] flex-col items-center border-r border-border bg-card py-4 lg:flex print:hidden"
      >
        <Link href="/" aria-label="Celebration Copilot home" className="mb-8 rounded-full">
          <LogoMark size={32} />
        </Link>
        <ul className="flex w-full flex-col gap-2 px-2">
          <RailItems active={active} onSelect={onSelect} compact={false} />
        </ul>
      </nav>

      <nav
        aria-label="Plan sections"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm lg:hidden print:hidden"
      >
        <ul className="mx-auto flex max-w-md px-2">
          <RailItems active={active} onSelect={onSelect} compact />
        </ul>
      </nav>
    </>
  );
}
