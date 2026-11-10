# ADR-004: Kyu Appearance Theme System (7 themes, Blueberry Sorbet default)

**Status:** Accepted by Owner (Bri), 2026-11-09 — implementation pending
**Branch:** `UI-UX-Version-1` · **Baseline:** `1e0dd2e`
**Note on numbering:** ADR-002 and ADR-003 exist on `main` (provider pilot; To do / Done only). This record is numbered 004 to avoid a collision when branches merge.

## Context

The Home composite (layout, components, Geist typography) is approved. Several rounds of colour exploration on the *Kyu — Color & Type System* design canvas ended with seven light/dark directions built from the Owner's colour steer, Mae's Pantone pastel chart and her dark-mode references ("the colours should still pop in dark mode"). Sprint 02 (`f70464f`) already introduced CSS-variable theming and four of the seven themes, but course colours are still hard-coded and the default theme's values drifted from the spec.

## Decision

1. Kyu ships an **appearance system of seven colour themes**, each with Light and Dark: Cobalt Porcelain, Milkglass Mint, Lilac Soda, Peach Cloud, **Blueberry Sorbet (default, light)**, Citrus Bloom, Midnight Sundae. All seven are user-selectable in Settings → Appearance.
2. **Colour is the only variable between themes.** Layout, components, spacing, radii and typography (Geist / Geist Mono) are identical in every theme.
3. Canonical values are `docs/design/appearance/kyu-appearance-tokens.json`; implementation must not invent or approximate colours.
4. **Course colours are theme-owned, ordered slots** (`--course-N-*`), assigned to courses by index, and used consistently for folder, tab, chip, sidebar dot, calendar event and deadline bar. Hue-named course variables are retired.
5. **Dark-mode rule:** course colours stay vivid with near-black text; surfaces stay neutral; never light text on pastel.
6. **Each theme owns its primary.** The legacy global accent (`data-accent`) no longer overrides theme colours.
7. Status colours (Mine / Official / Source; success, warning, danger, info) are semantic and independent of course colours; ADR-003 (To do / Done only) is unaffected.

## Alternatives considered

- **Single Blueberry Sorbet theme only:** simplest, but discards approved directions the Owner wants available as appearances.
- **Keep hue-named course variables:** breaks as soon as a theme lacks that hue (already happening in Sprint 02).
- **Per-user free colour picking for courses:** more flexible, but loses the contrast guarantees; slot-based choice within the active theme keeps them.

## Consequences

- `course-pastels.ts` and its consumers must move from fixed hexes to slot variables (one refactor touching ~10 components).
- Five demo courses need ≥5 slots; slots 5–6 in six themes are extensions not drawn on the canvas (contrast-checked; design may swap them).
- Token pairs were checked computationally (682 pairs, 0 failures — `evidence/appearance-tokens-contrast-2026-11-09.json`); real UI verification is still required after implementation.

## References

- Handoff: `docs/design/appearance/KYU_APPEARANCE_THEMES_HANDOFF_v1.0.md`
- Design canvas: *Kyu — Color & Type System* (link in the handoff)
