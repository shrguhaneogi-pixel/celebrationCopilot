import * as React from 'react';
import { starPath } from '@/components/brand/mark';

export interface IconProps extends Omit<React.SVGAttributes<SVGSVGElement>, 'children'> {
  size?: number;
  title?: string;
}

export type IconComponent = (props: IconProps) => React.JSX.Element;

type Spark = readonly [cx: number, cy: number, r: number];

/**
 * Monoline icon factory: 24px grid, 1.75px `currentColor` stroke, round joins,
 * plus coral-to-gold spark accents. Sparks are the only filled shapes.
 */
function createIcon(displayName: string, sparks: readonly Spark[], body: React.ReactNode): IconComponent {
  function Icon({ size = 20, title, ...props }: IconProps) {
    const gradientId = React.useId();
    return (
      <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        role={title ? 'img' : undefined}
        aria-label={title}
        aria-hidden={title ? undefined : true}
        {...props}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="24" x2="24" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#FF5A5F" />
            <stop offset="0.5" stopColor="#FF8243" />
            <stop offset="1" stopColor="#FFC837" />
          </linearGradient>
        </defs>
        {body}
        {sparks.map(([cx, cy, r]) => (
          <path key={`${cx}-${cy}`} d={starPath(cx, cy, r)} fill={`url(#${gradientId})`} stroke="none" />
        ))}
      </svg>
    );
  }
  Icon.displayName = displayName;
  return Icon;
}

export const CopilotIcon = createIcon(
  'CopilotIcon',
  [[17, 6, 3.4], [8.5, 4.5, 1.8]],
  <>
    <path d="M3.5 20.5 12 12" />
    <path d="m10.5 13.5-2-2" />
    <path d="M13.5 15.5h7v4.5h-3.5L15.5 21.5V20h-2z" />
  </>
);

export const TimelineIcon = createIcon(
  'TimelineIcon',
  [[19.5, 12, 2.4]],
  <>
    <circle cx="6" cy="5" r="2" />
    <circle cx="6" cy="12" r="2" />
    <circle cx="6" cy="19" r="2" />
    <path d="M6 7v3M6 14v3M11 5h9M11 12h4.5M11 19h7" />
  </>
);

export const InvitesIcon = createIcon(
  'InvitesIcon',
  [[12, 9.5, 2.4]],
  <>
    <path d="m3 10 9-6 9 6v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" />
    <path d="m3 10 9 6 9-6" />
  </>
);

export const GuestsIcon = createIcon(
  'GuestsIcon',
  [[19.5, 4, 2]],
  <>
    <circle cx="12" cy="8" r="3" />
    <path d="M6.5 20v-1a5.5 5.5 0 0 1 11 0v1" />
    <circle cx="4.5" cy="11" r="2" />
    <path d="M1.5 19.5V19a3.5 3.5 0 0 1 3-3.46" />
    <circle cx="19.5" cy="11" r="2" />
    <path d="M22.5 19.5V19a3.5 3.5 0 0 0-3-3.46" />
  </>
);

export const BudgetIcon = createIcon(
  'BudgetIcon',
  [[20, 4.5, 2]],
  <>
    <path d="M16 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2H5a2 2 0 0 1-2-1" />
    <path d="M20 11.5h-4a2 2 0 0 0 0 4h4" />
  </>
);

/* Handshake geometry adapted from lucide (ISC). */
export const VendorsIcon = createIcon(
  'VendorsIcon',
  [[12, 21, 1.8]],
  <>
    <path d="m11 17 2 2a1 1 0 1 0 3-3" />
    <path d="m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4" />
    <path d="m21 3 1 11h-2" />
    <path d="M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3" />
    <path d="M3 4h8" />
  </>
);

export const VenueIcon = createIcon(
  'VenueIcon',
  [[19.5, 5, 1.9]],
  <>
    <path d="M3 11c4-1 7-3 9-6 2 3 5 5 9 6" />
    <path d="M5 11v9M19 11v9M3 20h18" />
    <path d="M9.5 20v-4a2.5 2.5 0 0 1 5 0v4" />
    <path d="M12 5V2" />
  </>
);

export const MusicIcon = createIcon(
  'MusicIcon',
  [[4.5, 6, 2.1]],
  <>
    <path d="M9 18V6l10-2v12" />
    <circle cx="6.5" cy="18" r="2.5" />
    <circle cx="16.5" cy="16" r="2.5" />
  </>
);

export const CateringIcon = createIcon(
  'CateringIcon',
  [[19, 5.5, 2]],
  <>
    <path d="M4 16a8 8 0 0 1 16 0" />
    <path d="M2.5 16h19M5 19.5h14M12 8V6" />
  </>
);

export const SeatingIcon = createIcon(
  'SeatingIcon',
  [[12, 12, 2.3]],
  <>
    <circle cx="12" cy="12" r="5" />
    <path d="M9.5 3.5h5M9.5 20.5h5M3.5 9.5v5M20.5 9.5v5" />
  </>
);

export const ScheduleIcon = createIcon(
  'ScheduleIcon',
  [[8.5, 14, 1.9]],
  <>
    <path d="M20 11V6.5A1.5 1.5 0 0 0 18.5 5h-13A1.5 1.5 0 0 0 4 6.5v12A1.5 1.5 0 0 0 5.5 20H11" />
    <path d="M16 3v3M8 3v3M4 9h16" />
    <circle cx="17" cy="17" r="4" />
    <path d="M17 15v2l1.25.9" />
  </>
);

export const SettingsIcon = createIcon(
  'SettingsIcon',
  [[19, 12, 2.3]],
  <>
    <path d="M4 6h8M16 6h4" />
    <circle cx="14" cy="6" r="2" />
    <path d="M4 12h11" />
    <path d="M4 18h3M11 18h9" />
    <circle cx="9" cy="18" r="2" />
  </>
);
