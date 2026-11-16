# 011 — Design tokens

## Context

Phase 0.2 added placeholder color, type, and spacing tokens. Sign-up is the first real screen. Elizabeth does not have a full visual direction yet. `plan.md` 8.4 is copy for empty and error states and says no redesign, so a later phase will not restyle the app. If each screen hardcodes its own colors and sizes, a palette change becomes a rewrite.

## Options

1. **Recommended:** Keep cosmetic values in `global.css`. Screens use token names. Arrange each screen when that screen is built.
2. Design every future screen's look now, before those screens exist.
3. Wait for a visual pass after the product screens exist. `plan.md` 8.4 forbids that pass.

## Decision

Option 1, chosen by Elizabeth on Oct 28, 2026.

`global.css` holds the values. `tailwind.config.js` only maps token names onto those variables. Components do not contain hex, raw rgb, or one-off font sizes.

| Token | Use |
| --- | --- |
| `background`, `foreground`, `muted` | Page, main text, quiet text |
| `line` | Strokes on fields and menus. Matches `muted` until those should differ |
| `accent`, `accent-foreground` | Primary button and links |
| `overlay` | Dim layer behind a popup |
| `mark` | The word Qara on arrival. Larger than a screen title |
| `display`, `body`, `caption` | Type |
| `xs` through `xl` | Spacing |
| `rounded-sm`, `rounded-md` | Corner radius |

## Consequences

- `.cursor/rules/design-tokens.mdc` tells agents to style screens with these names.
- Change the look in `global.css`. Do not restyle screens one by one.
- Build a screen's layout when that screen is the current step. Do not invent layouts for screens that are not built yet.
- Do not add a component library to hold the look. `plan.md` 0.2 already limits primitives to `Button`.
- Palette, type roles, corners, spacing, and voice are chosen in [`docs/brand-principles.md`](../brand-principles.md). This decision still holds: those values live in `global.css`, and screens use the token names.
