import { CateringIcon, IconComponent, MusicIcon, ScheduleIcon, VenueIcon } from './index';

const CATEGORY_ICONS: ReadonlyArray<readonly [RegExp, IconComponent]> = [
  [/venue|location|hall|decor/i, VenueIcon],
  [/cater|food|drink|bar|cake|menu/i, CateringIcon],
  [/music|entertain|band|dj|sound/i, MusicIcon],
];

/** Picks the brand icon for a free-text milestone, budget, or vendor category. */
export function categoryIcon(category: string): IconComponent {
  const match = CATEGORY_ICONS.find(([pattern]) => pattern.test(category));
  return match ? match[1] : ScheduleIcon;
}
