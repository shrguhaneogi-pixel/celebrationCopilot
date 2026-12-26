# Celebration Copilot Design System

Source of truth for visual work. Tokens live in `src/app/globals.css`; do not hard-code new colours in components.

## Tokens

| Role | Value | Tailwind |
|---|---|---|
| Canvas background (warm alabaster) | `#F9F6F0` | `bg-background`, `bg-canvas` |
| Primary ink and dark surfaces (midnight navy) | `#0B132B` | `text-foreground`, `bg-primary`, `bg-ink` |
| Muted ink (4.5:1+ on canvas) | `#5A6072` | `text-muted-foreground` |
| Hairline borders, 1px solid | `#E5E0D8` | `border-border` |
| Card surfaces | `#FFFFFF`, radius 12-16px | `bg-card`, `rounded-card` (14px) |
| Sunken surface | `#F3EFE7` | `bg-muted` |
| Sunset Soiree gradient | `linear-gradient(135deg, #FF5A5F 0%, #FF8243 50%, #FFC837 100%)` | `bg-sunset` |
| Sunset glow | `0 4px 20px rgba(255, 90, 95, 0.15)` | `shadow-sunset` |
| Danger | `#B3261E` | `text-destructive` |

## Typography

- Display: Playfair Display (`font-display`) for page titles, hero copy, and card titles only.
- UI and body: Inter with `"Segoe UI", system-ui` fallbacks (`font-sans`, the default).
- Fonts load through `next/font/google` in `src/app/layout.tsx` and are mapped in `@theme inline`. Never add `<link>` tags to Google Fonts.

## Brand mark

- Always the interlocking dual-C ribbon with a four-pointed starburst: `LogoMark` / `Logo` in `src/components/brand/Logo.tsx`; favicon in `src/app/icon.svg`. Geometry is shared via `src/components/brand/mark.ts`.
- No other emblem. The favicon keeps its navy tile and light keyline so it reads on light and dark browser tabs.

## Icons

- Product icons come from `src/components/icons` (Copilot, Timeline, Invites, Guests, Budget, Vendors, Venue, Music, Catering, Seating, Schedule, Settings): 24px grid, 1.75px `currentColor` stroke, round caps and joins, one or two coral-to-gold sparks as the only filled shapes.
- `lucide-react` is allowed only for small utility glyphs (close, check, plus, trash, spinner, arrows) with `strokeWidth={1.75}`.
- Never embed raster images or cropped screenshots as icons.

## Rules

1. Zero emojis in UI, placeholders, headings, copy, or persisted messages rendered to users.
2. Negative space first: one idea per section, generous padding, no decorative boxes around boxes.
3. Copy is minimal: no redundant headings, filler taglines, or labels repeated inside a card that its title already states.
4. Depth comes from hairlines, not shadows. The only coloured shadow is `shadow-sunset` on gradient elements.
5. The gradient is an accent: primary call to action, active Copilot state, progress, and brand sparks. Never as a page background or body text colour.
6. Text on the gradient is always midnight navy `#0B132B` (white fails WCAG at the gold end). Gradient controls need visible hover and `focus-visible` states.
7. Body and muted text must meet WCAG AA (4.5:1) on canvas and card surfaces.
8. Do not present features that are not backed by `EventPlan` data (RSVP tracking, guest lists, seating charts). Illustrative samples must be labelled as samples.
9. Keep `print:hidden` on navigation chrome (`AppRail`, headers) and preserve the `@media print` block.
10. No raster assets in git; mockups stay out of the repository.

## Layout

- Landing `/`: minimal nav, serif hero, prompt bar with a Sunset Soiree Plan button, three illustrative preview cards.
- Planner `/plan`: left icon rail (bottom bar on mobile), centre workspace (Timeline, Budget, Vendors, Invitation Preview), slim right Copilot panel (toggle on mobile).
