import * as React from 'react';
import { cn } from '@/lib/utils';
import { INNER_C, OUTER_C, starPath } from './mark';

interface LogoMarkProps extends Omit<React.SVGAttributes<SVGSVGElement>, 'children'> {
  size?: number;
  /** `ink` draws the outer ribbon in the current text colour; `sunset` draws both ribbons in the gradient. */
  tone?: 'ink' | 'sunset';
  title?: string;
}

export function LogoMark({ size = 32, tone = 'ink', title, className, ...props }: LogoMarkProps) {
  const gradientId = React.useId();
  const fill = `url(#${gradientId})`;

  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      fill="none"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      className={cn('shrink-0', className)}
      {...props}
    >
      <defs>
        <linearGradient id={gradientId} x1="6" y1="42" x2="42" y2="6" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FF5A5F" />
          <stop offset="0.5" stopColor="#FF8243" />
          <stop offset="1" stopColor="#FFC837" />
        </linearGradient>
      </defs>
      <path d={OUTER_C} stroke={tone === 'ink' ? 'currentColor' : fill} strokeWidth="5" />
      <path d={INNER_C} fill={fill} />
      <path d={starPath(38, 24, 6.5)} fill={fill} />
    </svg>
  );
}

interface LogoProps {
  size?: number;
  className?: string;
}

export function Logo({ size = 28, className }: LogoProps) {
  return (
    <span className={cn('inline-flex items-center gap-2.5 text-foreground', className)}>
      <LogoMark size={size} />
      <span className="font-display text-[1.05rem] font-semibold leading-none whitespace-nowrap">Celebration Copilot</span>
    </span>
  );
}
