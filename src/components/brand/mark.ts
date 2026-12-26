/** Shared geometry for the dual-C ribbon mark (48x48 grid). Keep in sync with src/app/icon.svg. */
export const OUTER_C = 'M34.63 12.63A17 17 0 1 0 34.63 35.37';
/** Filled crescent that tapers into the outer ribbon's tips. */
export const INNER_C = 'M32.77 14.3A12.65 12.65 0 1 0 32.77 33.7A10.87 10.87 0 1 1 32.77 14.3Z';

/** Four-pointed starburst centred on (cx, cy) with tip radius r. */
export function starPath(cx: number, cy: number, r: number): string {
  const k = Number((r * 0.2).toFixed(2));
  return [
    `M${cx} ${cy - r}`,
    `Q${cx + k} ${cy - k} ${cx + r} ${cy}`,
    `Q${cx + k} ${cy + k} ${cx} ${cy + r}`,
    `Q${cx - k} ${cy + k} ${cx - r} ${cy}`,
    `Q${cx - k} ${cy - k} ${cx} ${cy - r}Z`,
  ].join('');
}
