# M-08 Kyu Appearance Themes — Implementation Record

**Date:** 2026-11-09 · **Branch:** `UI-UX-Version-1` · **Base:** `96bc4a3` · **Executor:** Claude Code (single writer)
**Decision:** [ADR-004](../../decisions/ADR-004_2026-11-09_APPEARANCE_THEME_SYSTEM.md) · **Handoff:** [KYU_APPEARANCE_THEMES_HANDOFF_v1.0.md](KYU_APPEARANCE_THEMES_HANDOFF_v1.0.md)
**Scope:** colour only. No layout, spacing, radius, typography, component structure or behaviour change. M1 / M2 / M3A backend logic untouched.

## 1. Visual authority and how it was verified

The approved *Kyu — Color & Type System* canvas (https://claude.ai/artifact/Raf5SXDprsHUZNktZb5WEQ, version `1794174427-57ae`) is the master reference (Owner instruction, 2026-11-09). All 14 theme boards run one identical colour engine (`DIRS` table + derivations; identical hash across boards). It is stored verbatim in [`kyu-canvas-engine.extract.cjs`](kyu-canvas-engine.extract.cjs).

- `node scripts/appearance/diff-tokens.cjs` compares every canvas-drawn token in `kyu-appearance-tokens.json` with the engine for 7 themes × Light/Dark: **0 diffs**. The JSON is therefore a faithful export of the artifact, and the app is generated from it.
- `node scripts/appearance/build-themes.cjs` generates `src/app/kyu-themes.css` and `src/lib/appearance-themes.generated.ts` (plain Node, no WSL or OS dependency).

## 2. Owner decisions applied

- **Blueberry Sorbet light hero:** artifact value `#3F55B5` adopted (Owner confirmed artifact fidelity over the old muted `#415788`; handoff §6/§8 exception resolved).
- Default: Blueberry Sorbet, Light. "System" mode keeps working.

## 3. Corrections: previous code vs artifact

### 3.1 Token values in the old `globals.css` (generated comparison, 61 rows)

Course rows show the old hue-named variable and the slot it maps to. Most course-slot differences are G3: hue names were forced into other themes in the wrong order (e.g. IM201 is slot 2 = Orchid in Blueberry, previously Mint).

| Theme | Mode | Token | Code (before) | Artifact (now) |
|---|---|---|---|---|
| blueberry-sorbet | light | `--primary` | `#3F5585` | `#3F55B5` |
| blueberry-sorbet | light | `--link` | `#345BAD` | `#3A50AD` |
| blueberry-sorbet | light | `--today-hero` | `#415788` | `#3F55B5` |
| blueberry-sorbet | light | `--course-baby-blue-text` (→ `--course-1-text`) | `#3B4065` | `#3B4D65` |
| blueberry-sorbet | light | `--course-orchid-text` (→ `--course-2-text`) | `#534150` | `#53415D` |
| blueberry-sorbet | dark | `--canvas` | `#0E1210` | `#0E121D` |
| blueberry-sorbet | dark | `--surface` | `#161829` | `#161B29` |
| blueberry-sorbet | dark | `--text-secondary` | `#AEB6C8` | `#AEB6CB` |
| blueberry-sorbet | dark | `--border` | `#2B2D40` | `#262D40` |
| blueberry-sorbet | dark | `--link` | `#9EB0F7` | `#A9B9F8` |
| blueberry-sorbet | dark | `--today-hero` | `#415788` | `#4157B8` |
| blueberry-sorbet | dark | `--course-baby-blue-bg` (→ `--course-1-bg`) | `#8088F2` | `#8DB8F2` |
| blueberry-sorbet | dark | `--course-baby-blue-text` (→ `--course-1-text`) | `#04060C` | `#181F28` |
| blueberry-sorbet | dark | `--course-orchid-text` (→ `--course-2-text`) | `#04060C` | `#171219` |
| blueberry-sorbet | dark | `--course-salmon-text` (→ `--course-3-text`) | `#04060C` | `#2D1E19` |
| blueberry-sorbet | dark | `--course-mint-text` (→ `--course-4-text`) | `#04060C` | `#1C2D27` |
| milkglass-mint | light | `--course-orchid-bg` (→ `--course-2-bg`) | `#E2D8F6` | `#D2EBDC` |
| milkglass-mint | light | `--course-orchid-text` (→ `--course-2-text`) | `#504665` | `#3D5A4B` |
| milkglass-mint | light | `--course-salmon-bg` (→ `--course-3-bg`) | `#FBD3C2` | `#E2D8F6` |
| milkglass-mint | light | `--course-salmon-text` (→ `--course-3-text`) | `#66453A` | `#504665` |
| milkglass-mint | light | `--course-mint-bg` (→ `--course-4-bg`) | `#D2EBDC` | `#C7ECEC` |
| milkglass-mint | light | `--course-mint-text` (→ `--course-4-text`) | `#3D5A4B` | `#355A59` |
| milkglass-mint | dark | `--link` | `#7FD6BC` | `#86DCC2` |
| milkglass-mint | dark | `--course-baby-blue-text` (→ `--course-1-text`) | `#040A0A` | `#1C262F` |
| milkglass-mint | dark | `--course-orchid-bg` (→ `--course-2-bg`) | `#B9A3EC` | `#8ED3AE` |
| milkglass-mint | dark | `--course-orchid-text` (→ `--course-2-text`) | `#040A0A` | `#1F2E26` |
| milkglass-mint | dark | `--course-salmon-bg` (→ `--course-3-bg`) | `#F4A68A` | `#B9A3EC` |
| milkglass-mint | dark | `--course-salmon-text` (→ `--course-3-text`) | `#040A0A` | `#191620` |
| milkglass-mint | dark | `--course-mint-bg` (→ `--course-4-bg`) | `#8ED3AE` | `#7CD3D0` |
| milkglass-mint | dark | `--course-mint-text` (→ `--course-4-text`) | `#040A0A` | `#1B2E2E` |
| lilac-soda | light | `--course-baby-blue-bg` (→ `--course-1-bg`) | `#CBDDF5` | `#DCCBF6` |
| lilac-soda | light | `--course-baby-blue-text` (→ `--course-1-text`) | `#3E4E64` | `#4D4164` |
| lilac-soda | light | `--course-orchid-bg` (→ `--course-2-bg`) | `#DCCBF6` | `#F6CFE2` |
| lilac-soda | light | `--course-orchid-text` (→ `--course-2-text`) | `#4D4164` | `#644454` |
| lilac-soda | light | `--course-salmon-bg` (→ `--course-3-bg`) | `#F6CFE2` | `#CBDDF5` |
| lilac-soda | light | `--course-salmon-text` (→ `--course-3-text`) | `#644454` | `#3E4E64` |
| lilac-soda | dark | `--link` | `#C2AEF5` | `#C8B6F7` |
| lilac-soda | dark | `--course-baby-blue-bg` (→ `--course-1-bg`) | `#94BBEE` | `#B79CEE` |
| lilac-soda | dark | `--course-baby-blue-text` (→ `--course-1-text`) | `#07060B` | `#120F17` |
| lilac-soda | dark | `--course-orchid-bg` (→ `--course-2-bg`) | `#B79CEE` | `#F0A3C8` |
| lilac-soda | dark | `--course-orchid-text` (→ `--course-2-text`) | `#07060B` | `#2C1E24` |
| lilac-soda | dark | `--course-salmon-bg` (→ `--course-3-bg`) | `#F0A3C8` | `#94BBEE` |
| lilac-soda | dark | `--course-salmon-text` (→ `--course-3-text`) | `#07060B` | `#1B222B` |
| lilac-soda | dark | `--course-mint-text` (→ `--course-4-text`) | `#07060B` | `#1D2D26` |
| midnight-sundae | light | `--course-baby-blue-bg` (→ `--course-1-bg`) | `#C9E9FA` | `#E8D5FA` |
| midnight-sundae | light | `--course-baby-blue-text` (→ `--course-1-text`) | `#3C5768` | `#504567` |
| midnight-sundae | light | `--course-orchid-bg` (→ `--course-2-bg`) | `#E8D5FA` | `#C9E9FA` |
| midnight-sundae | light | `--course-orchid-text` (→ `--course-2-text`) | `#504567` | `#3C5768` |
| midnight-sundae | light | `--course-salmon-bg` (→ `--course-3-bg`) | `#FDE2C3` | `#E1F7D5` |
| midnight-sundae | light | `--course-salmon-text` (→ `--course-3-text`) | `#695036` | `#4A613E` |
| midnight-sundae | light | `--course-mint-bg` (→ `--course-4-bg`) | `#E1F7D5` | `#FDE2C3` |
| midnight-sundae | light | `--course-mint-text` (→ `--course-4-text`) | `#4A613E` | `#695036` |
| midnight-sundae | dark | `--link` | `#A9A8FF` | `#B3B2FF` |
| midnight-sundae | dark | `--course-baby-blue-bg` (→ `--course-1-bg`) | `#8CCBF2` | `#B9A0F0` |
| midnight-sundae | dark | `--course-baby-blue-text` (→ `--course-1-text`) | `#050509` | `#18151F` |
| midnight-sundae | dark | `--course-orchid-bg` (→ `--course-2-bg`) | `#B9A0F0` | `#8CCBF2` |
| midnight-sundae | dark | `--course-orchid-text` (→ `--course-2-text`) | `#050509` | `#1E2B34` |
| midnight-sundae | dark | `--course-salmon-bg` (→ `--course-3-bg`) | `#F5B97E` | `#A9DC8E` |
| midnight-sundae | dark | `--course-salmon-text` (→ `--course-3-text`) | `#050509` | `#283421` |
| midnight-sundae | dark | `--course-mint-bg` (→ `--course-4-bg`) | `#A9DC8E` | `#F5B97E` |
| midnight-sundae | dark | `--course-mint-text` (→ `--course-4-text`) | `#050509` | `#36291C` |

### 3.2 Other off-artifact colour sources removed (G2, G4, G5, G6, G9)

| Gap | Before | Now |
|---|---|---|
| G1 | 4 themes | 7 themes, canvas order, from the generated list |
| G2 | Folders, chips, dots, calendar events read fixed Blueberry hexes from `course-pastels.ts` (e.g. dark baby blue `#8088F2`), and IM201/DSA/PM/OOP colours were hard-coded per component (emerald, purple, amber, slate) | Every course surface reads the theme slot (`--course-N-bg/tab/edge/text/dot/title/copy/foot`); legacy keys map campus-blue→1, teal→2, violet→3, clay→4, graphite→5 |
| G3 | Hue-named course vars | Ordered slots; hue-named vars retired |
| G4 | `[data-accent="campus-blue"]` forced `--accent-primary: #1D4ED8` in every theme | Accent blocks removed; `--accent-*` resolve to the theme primary |
| G5 | Hero text hard-coded white | `--hero-text`, `--hero-text-soft`, `--hero-chip`, `--hero-dot`, `--hero-numeral` (Midnight Sundae dark: `#16122E` on lavender `#B9A0F0`) |
| G6 | ~900 palette utilities and brand hexes (`#265dad`, `#2563EB`, `#2B5A97`, slate/gray/emerald/amber/rose) | Theme tokens; statuses use semantic tokens (success/warning/danger/info, `done*` for Mine) |
| G8 | "Choose from the 4 … themes"; badge hard-coded "Blueberry Sorbet Active" | Count and active name come from the theme list |
| G9 | Night frame hard-coded sidebar `#16141e` and active `#265dad` | Night frame = theme sidebar; Quiet and Campus derive from theme tokens |
| — | Tailwind v4 `dark:` utilities followed the OS, not the app's colour mode | `@custom-variant dark` bound to `.dark` / `data-theme="dark"` |
| — | Folder paper, segmented controls and calendar badge used fixed white and grey | Canvas `paper`, `paper-back`, `paper-line`, `segment-bg`, `segment-on`, `calendar-badge-*` |

### 3.3 Sidebar ink

The canvas markup draws sidebar labels, rules and the source card with fixed translucent whites (`rgba(255,255,255,.72/.55/.14/.06)`) and "Not synced" in `#F2C784`. Those are used as `--nav-*`. The JSON's derived `sidebar-text/muted/border/card-bg` values (handoff §6: "derived, not canvas-critical") are not used.

### 3.4 Deliberate non-changes

- Brand logos (`brand-icons.tsx`) and material illustrations (`material-icons.tsx`) keep their own artwork colours.
- Layout, typography and component structure are unchanged. One pre-existing hydration warning remains on the colour-mode toggle (the theme store reads `localStorage` at module load); it is state logic, not colour, and is left as found.

## 4. Verification (2026-11-09)

| Check | Result |
|---|---|
| Artifact engine vs `kyu-appearance-tokens.json` (`diff-tokens.cjs`) | 0 diffs, 7 themes × 2 modes |
| Runtime cascade readback in the live app: 20 discriminating tokens and aliases × 7 themes × 2 modes on `<html>`, `<body>`, sidebar | 840 / 840 match the engine |
| `tsc --noEmit` over `src` | exit 0 (the repo-wide run also reports stale `.next/types` from another branch's routes; not part of this change) |
| ESLint on all 40 changed TS/TSX files | exit 0 |
| Routes `/home /settings /work /courses /courses/course-net101 /work/demo-net-101 /work/demo-pm-101 /updates` | 200 |
| Impeccable detector on changed UI | no findings |
| Rendered inspection | Home in all 14 theme × mode combinations, plus Settings, Courses and My Work, in [`evidence/appearance-m08-2026-11-09/`](../../../evidence/appearance-m08-2026-11-09/) |

**Not verified:** pixel-level overlay against the canvas boards (the canvas is a claude.ai artifact and was compared by engine values and visual inspection, not by image diff); Safari and Firefox; mobile widths.

## 5. Follow-up (2026-11-09): animation audit and hydration fix

Mae reported missing animations after `49fe82c`. Every animation and interaction token (transition, duration, animate, opacity, hover/active/focus variants) was counted per file against `96bc4a3`.

**Restored**
- 300 ms colour transitions on course pills and badges (they lived inside the old hex class strings in `course-pastels.ts`) and on This Week deadline cards.
- Dot-pattern crossfade on the Today hero and the deadlines card, now a theme-coloured masked layer with a 300 ms colour transition (the old version faded opacity).
- Hover changes: course-card "…" colour, sidebar Ask AI colour, My Work schedule card fill, course material tile fill, Latest Updates "Next" pill fill, Not-eligible button fill.

**Equivalent, not lost**: removed `dark:hover:` duplicates (the base hover now uses mode-aware tokens), per-course duplicate strings collapsed to one per element, and unused `course-pastels` fields. `globals.css` keyframes, the global 300 ms transitions and the reduced-motion guard are identical to `96bc4a3`.

**Hydration error fixed.** The theme store read `localStorage` while building its initial state, so the server rendered Light and the browser rendered the saved mode; React reported a mismatch on the colour-mode toggle. The store now starts from the same defaults on server and client, `initTheme()` loads saved values after mount, and `ThemeProvider` skips DOM sync until then. Colours still paint correctly on first load through the init script in `layout.tsx`.

**Verified:** `tsc` (src) and ESLint exit 0; 8 routes 200; no hydration errors across Dark → Light toggle, reload, theme change and System mode; dot layers and chips report 0.3 s transitions in the live page.

## 6. Follow-up 2 (2026-11-09): navigation and dropdown motion, Mae's layout notes

Investigation: the sidebar panel slide and SoftDropdown menus were identical in every commit from `0b7ce81` to `25b062e`, and the panel slide measured 224→0 px over 300 ms in the live app. Two motions had never existed in the repository: the Courses tree expanded instantly (`{coursesOpen && …}`), and the 11 `animate-in fade-in slide-in-from-*/zoom-in-95` entrances were inert because the `tw-animate-css` plugin they belong to is not installed.

Changes:
- Courses tree in the sidebar expands and collapses with a 300 ms height and opacity transition (measured 156→0 px and back); collapsed links are `inert`.
- `animate-in`, `fade-in`, `slide-in-from-top-2`, `slide-in-from-bottom-2` and `zoom-in-95` are defined in `globals.css` (no new dependency); reduced motion disables them. Verified the search dialog runs `kyu-enter`.
- Mae: removed the dotted background from the deadlines card; the This Week track line is now drawn inside each column so it is visible through all seven dots (it was hidden beneath the opaque day columns); removed the redundant segment bars under Weekly Momentum.

## 7. Follow-up 3 (2026-11-09): full-history motion audit

Animation and interaction tokens (transitions, durations, keyframes, transforms, hover/active/focus effects, opacity) were compared for every file across `ab184ec → 0b7ce81 → f70464f → 96bc4a3 → HEAD`, plus a scan for hovers that resolve to the same token as their base.

Restored (lost in `49fe82c` by the palette codemod):
- Card depth and hover-lift shadows: slate tints back on Latest Updates folders (incl. `hover:shadow-slate-300/60`), course folder body, course page hero, deadlines card and its calendar badge, submission panel and My Work schedule cards; dark mode uses black shadows instead.
- Glow on the active sidebar item and Connect sources button, now in the theme's nav colours.
- Hover darkening on the four submission action buttons and the calendar arrows (`primary-hover`), and the dropdown trigger border hover.
- This Week deadline chip hover scale (`hover:scale-[1.02]`, present before `f70464f`; the element still exists).

Not restored: motions removed by `f70464f` that belonged to elements the Home and Settings rebuild deleted (old progress-bar pulse, accent picker scale, in-progress dot pulse).
