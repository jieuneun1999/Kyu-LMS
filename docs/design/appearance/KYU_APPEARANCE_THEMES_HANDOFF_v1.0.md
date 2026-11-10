# Kyu Appearance Themes — Implementation Handoff v1.0

**Date:** 2026-11-09 · **Branch:** `UI-UX-Version-1` · **Baseline:** `1e0dd2e` (Sprint 02, M-07 `DEMO_READY`)
**Decision record:** [ADR-004](../../decisions/ADR-004_2026-11-09_APPEARANCE_THEME_SYSTEM.md)
**Receiving agent:** Claude Code (single writer) · **Prepared by:** design session with the Owner (Bri)

---

## 0. One-paragraph brief

Turn Settings → Appearance into a **7-theme appearance system** sourced from the approved *Kyu — Color & Type System* canvas (v5, colour steer). Every theme ships **Light and Dark**. **Blueberry Sorbet (light) is the default.** Themes change colour only: the approved Home composite layout, components and Geist / Geist Mono typography stay exactly as they are. The canonical values live in [`kyu-appearance-tokens.json`](kyu-appearance-tokens.json); a ready-to-adapt stylesheet is in [`kyu-appearance-themes.reference.css`](kyu-appearance-themes.reference.css). Do not invent colours; read them from those files.

## 1. Sources of truth (in precedence order)

1. `docs/design/appearance/kyu-appearance-tokens.json` — canonical tokens, 7 themes x light/dark, generated from the canvas engine.
2. `docs/design/appearance/kyu-appearance-themes.reference.css` — same tokens as CSS blocks using the selector pattern already in `src/app/globals.css`. Reference only; not imported anywhere yet.
3. `evidence/appearance-tokens-contrast-2026-11-09.json` — 682 foreground/background pairs checked (WCAG AA 4.5:1 for text, 3:1 for course dots): **0 failures**. This is a computed check of the token pairs, not a runtime UI test.
4. Design canvas (shared by link): *Kyu — Color & Type System* — https://claude.ai/artifact/Raf5SXDprsHUZNktZb5WEQ (overview, evaluation, and Light / Dark / token sheet for each theme). A PDF export of the same canvas exists (owner has it); it was not committed because of size.

## 2. The seven themes

Order in the picker = order below. Course slots map to courses by index (see §4). Slots marked *extension* are not drawn on the canvas; they were added so all five demo courses get a colour in every theme (same rules, contrast-checked) — the Owner/Mae may swap them.

| Theme (id) | Light: primary · hero · canvas · surface | Dark: primary · hero (text) · canvas · surface | Course slots (light → dark) |
|---|---|---|---|
| **Cobalt Porcelain** (`cobalt-porcelain`) | `#2852C7` · `#2852C7` · `#F3F5F9` · `#FFFFFF` | `#3459C8` · `#3459C8` (`#FFFFFF`) · `#0F141E` · `#171E2B` | 1. Peach `#F5B262` → `#EC8C52`<br>2. Sage `#8DD0B6` → `#45B18E`<br>3. Lilac `#BC93C8` → `#B07EBA`<br>4. Powder blue `#82B6DE` → `#79A9D8`<br>5. Butter `#F7DA6C` → `#F6C744` *(extension)*<br>6. Rose `#F0959D` → `#EE6E7A` *(extension)* |
| **Milkglass Mint** (`milkglass-mint`) | `#2A7564` · `#2A7564` · `#F2F7F5` · `#FFFFFF` | `#7FD6BC` · `#2A7262` (`#FFFFFF`) · `#0D1817` · `#152321` | 1. Powder blue `#C9E3F7` → `#8EC3EC`<br>2. Sage `#D2EBDC` → `#8ED3AE`<br>3. Lavender `#E2D8F6` → `#B9A3EC`<br>4. Turquoise `#C7ECEC` → `#7CD3D0`<br>5. Butter `#F6ECC0` → `#E9D27A` *(extension)*<br>6. Blush `#F4D3DF` → `#EBA3BC` *(extension)* |
| **Lilac Soda** (`lilac-soda`) | `#6B57A8` · `#6B57A8` · `#F6F4FA` · `#FFFFFF` | `#C2AEF5` · `#6650A8` (`#FFFFFF`) · `#141119` · `#1D1924` | 1. Lilac `#DCCBF6` → `#B79CEE`<br>2. Blush `#F6CFE2` → `#F0A3C8`<br>3. Blue mist `#CBDDF5` → `#94BBEE`<br>4. Mint `#CBEBDD` → `#86D4B2`<br>5. Peach `#F9D6C4` → `#F2A986` *(extension)*<br>6. Butter `#F6EBBE` → `#E8D07A` *(extension)* |
| **Peach Cloud** (`peach-cloud`) | `#B0533F` · `#B0533F` · `#FAF6F2` · `#FFFDFB` | `#F2A48F` · `#A64F3D` (`#FFFFFF`) · `#18120F` · `#221A16` | 1. Peach `#F9D2BC` → `#F2A27E`<br>2. Sage `#D4E7D2` → `#98CC94`<br>3. Periwinkle `#D3D9F5` → `#A4B1EE`<br>4. Apricot `#FBDDAE` → `#F0B970`<br>5. Blush `#F4CFDA` → `#E99DB3` *(extension)*<br>6. Mist blue `#CFE2EE` → `#8FBCD9` *(extension)* |
| **Blueberry Sorbet** (`blueberry-sorbet`) — **DEFAULT** | `#3F55B5` · `#3F55B5` · `#F2F5FA` · `#FFFFFF` | `#9EB0F7` · `#4157B8` (`#FFFFFF`) · `#0E121D` · `#161B29` | 1. Baby blue `#C8DDF8` → `#8DB8F2`<br>2. Orchid `#E5CDEE` → `#C79BDD`<br>3. Salmon `#FBD3C2` → `#F4A68A`<br>4. Mint `#CBEBDF` → `#84D2B6`<br>5. Butter `#F6EAB8` → `#E9CF6E` *(extension)*<br>6. Pear `#DDEFC9` → `#AED68A` *(extension)* |
| **Citrus Bloom** (`citrus-bloom`) | `#56702F` · `#56702F` · `#F7F7EF` · `#FFFFFC` | `#C3DE82` · `#526C2C` (`#FFFFFF`) · `#12150D` · `#1B1F15` | 1. Pear `#DDEFC2` → `#B6DB7C`<br>2. Butter `#F9EBB0` → `#EED46A`<br>3. Lilac `#E1D6F5` → `#B9A3EA`<br>4. Apricot `#FBD9B5` → `#F2B173`<br>5. Sky `#CFE3F5` → `#90BDE8` *(extension)*<br>6. Blush `#F6D3DF` → `#EDA3BD` *(extension)* |
| **Midnight Sundae** (`midnight-sundae`) | `#4B4FC4` · `#4B4FC4` · `#F4F4F9` · `#FFFFFF` | `#A9A8FF` · `#B9A0F0` (`#16122E`) · `#0F1019` · `#181926` | 1. Lilac `#E8D5FA` → `#B9A0F0`<br>2. Baby blue `#C9E9FA` → `#8CCBF2`<br>3. Pear `#E1F7D5` → `#A9DC8E`<br>4. Peach `#FDE2C3` → `#F5B97E`<br>5. Lemon `#FCF6B3` → `#EBD76A`<br>6. Pink `#FCDCF3` → `#F2A3D2`<br>7. Coral `#FAAEAD` → `#F28A88` |

Personality copy for each theme card is in `tokens.json → themes.<id>.personality`.

### Default theme — Blueberry Sorbet core tokens

| Token | Light | Dark |
|---|---|---|
| `--ground` | `#DCE2EC` | `#070A14` |
| `--canvas` | `#F2F5FA` | `#0E121D` |
| `--surface` | `#FFFFFF` | `#161B29` |
| `--sidebar` | `#121729` | `#04060C` |
| `--border` | `#DFE5EF` | `#262D40` |
| `--text-primary` | `#141B2E` | `#E7EBF5` |
| `--text-secondary` | `#465069` | `#AEB6CB` |
| `--text-tertiary` | `#57617A` | `#9098AF` |
| `--primary` | `#3F55B5` | `#9EB0F7` |
| `--primary-text` | `#FFFFFF` | `#0E1430` |
| `--link` | `#3A50AD` | `#A9B9F8` |
| `--today-hero` | `#3F55B5` | `#4157B8` |
| `--hero-text` | `#FFFFFF` | `#FFFFFF` |
| `--sidebar-active-bg` | `#3F55B5` | `#9EB0F7` |
| `--sidebar-active-text` | `#FFFFFF` | `#0E1430` |
| `--focus-ring` | `#5C6FC0` | `#9EB0F7` |
| `--today-band` | `#F2F3FA` | `#282E44` |
| `--course-1-bg` | `#C8DDF8` | `#8DB8F2` |
| `--course-1-tab` | `#B0CEF6` | `#799ED0` |
| `--course-1-text` | `#3B4D65` | `#181F28` |
| `--course-1-dot` | `#7497C6` | `#8DB8F2` |
| `--done` | `#1E7A46` | `#6FD39A` |
| `--done-bg` | `#E3F3E8` | `#183631` |
| `--done-text` | `#17633A` | `#9BE3B8` |
| `--success` | `#1E7A46` | `#6FD39A` |
| `--warning` | `#9A5B00` | `#F2C27A` |
| `--danger` | `#B42318` | `#F49A90` |
| `--info` | `#2F5FC4` | `#93B4F5` |

Full set (hover, pressed, disabled, overlay, widget bezel, sidebar states, calendar badge, semantic borders, course slots 1–6 with tab/edge/dot/title/copy/foot) is in the JSON/CSS.

## 3. What already exists (Sprint 02) and what is missing

**Already in place — keep:** CSS-variable bridge in `tailwind.config.ts` + `@theme` in `globals.css`; `data-workspace-theme` + `.dark`/`data-theme="dark"` applied to `<html>` and `<body>` (`theme-store.ts`, `theme-provider.tsx`); inline no-flash init in `layout.tsx`; 300 ms colour transitions with `prefers-reduced-motion` guard; Settings → Workspace Theme picker; four themes partially defined (Milkglass Mint, Lilac Soda, Blueberry Sorbet, Midnight Sundae).

**Gaps found while grounding this handoff (verified by reading the code at `1e0dd2e`):**

| # | Gap | Where | Effect |
|---|---|---|---|
| G1 | Only 4 of 7 themes exist. Missing **Cobalt Porcelain, Peach Cloud, Citrus Bloom**. | `theme-store.ts` `WorkspaceTheme`, `settings/page.tsx` options, `globals.css` | Not selectable. |
| G2 | **Course colours ignore the theme.** Folders, chips, dots and calendar events read hard-coded Blueberry hexes from `src/lib/course-pastels.ts` (`PASTEL_SCHEMES`, keyed by `AccentColor`). The `--course-*` CSS vars in `globals.css` are not used by any component (0 usages). | `course-pastels.ts` + its consumers: `next-up-section`, `latest-updates`, `sidebar`, `personal-task-sheet`, `work-calendar`, `work-list`, `next-up-card`, `course-card`, `course-code`, `courses/[courseId]/page` | Switching theme leaves every folder Blueberry-coloured. |
| G3 | Course CSS vars are **named by Blueberry hues** (`baby-blue / orchid / salmon / mint`) and reused in other themes, so hues get forced into wrong slots (e.g. Milkglass Mint has no salmon but defines `--course-salmon-bg: #FBD3C2`). | `globals.css` | Wrong colours per theme. |
| G4 | **Legacy accent overrides the theme.** `applyThemeToDOM` always sets `data-accent` (store default `campus-blue`; there is no accent picker in the UI), and `[data-accent="campus-blue"]` sets `--accent-primary: #1D4ED8`, which wins over every theme's primary. ~10 components read `--accent-*`. | `globals.css` accent blocks, `theme-store.ts`, `theme-provider.tsx` | Accent-driven UI stays campus blue in all themes. |
| G5 | **Hero text is hard-coded white** (`text-white` on `bg-hero`). Midnight Sundae dark uses a lavender hero that needs dark text (`--hero-text: #16122E`). | `home/page.tsx` hero, `this-week-summary-card.tsx` | White on lavender ≈ 2.3:1, fails AA. |
| G6 | ~52 hard-coded blue / emerald / purple utilities (`bg-blue-*`, `#265DAD`, `#2563EB`, ...) remain. | 18 files; hotspots: `submission-panel`, `work-sidebar-schedule`, `compact-calendar`, `work/[itemId]/page` | Those spots won't follow the theme. |
| G7 | **Blueberry Sorbet values differ from the canvas spec**, most look like one-character transcription slips from the PDF (B read as 8). See §6. | `globals.css` `:root` and dark block | Off-spec default. |
| G9 | **Night frame hard-codes the sidebar.** `[data-frame="night"]` (the default frame) sets `--sidebar-bg: #16141e` and `--sidebar-active-bg / --sidebar-btn: #265dad`; for the default theme it wins over `:root` (same specificity, later in the file). Quiet/Campus frames derive from `--accent-*` (fixed by Phase 4). | `globals.css` frame blocks | Sidebar and selected nav ignore the theme. |
| G8 | Settings copy says "Choose from the 4 Kyu design system themes" and the badge "Blueberry Sorbet Active" is hard-coded. | `settings/page.tsx` | Wrong when another theme is active. |

## 4. Required design rules (from the canvas — do not reinterpret)

1. **Colour is the only variable.** No layout, spacing, radius, font-family or component changes. Typography stays Geist + Geist Mono.
2. **Course identity = slot index, not hue name.** Each theme defines ordered slots `--course-N-*` (bg, tab, edge, text, dot, title, copy, foot). Demo mapping: 1 NET101, 2 IM201, 3 DSA301, 4 PM101, 5 OOP201; further courses take the next slot, wrapping if needed. The same slot colours the folder, folder tab, course chip, sidebar dot, calendar event and deadline bar.
3. **Light mode:** course fills are pastels (`--course-N-bg`), labels use the same hue darkened (`--course-N-text`, ≥5:1). Never pastel text on white.
4. **Dark mode (Mae's rule):** course fills stay **vivid** (`--course-N-bg` is the richer column-4-style tone) with **near-black text** (`--course-N-title`, `--course-N-text`). Never light text on pastel. Surfaces stay neutral; only course elements, badges and the hero carry colour.
5. **Cobalt Porcelain** course colours follow the Pantone chart exactly: light = column 3 (PMS 150, 338, 2567, 292), dark = column 4 (PMS 1575, 339, 2577, 284). Hex values are screen matches from the reference image.
6. **Status colours are semantic and separate from course colours:** Mine (To do / Done → `--done*`), Official (Verified → success, Pending → warning, Not submitted → neutral), Source connection (connected/success, not synced/warning, simulated/info). Never colour alone — keep icons and labels (ADR-003 To do / Done only stays in force).
7. **Default:** Blueberry Sorbet, Light. "System" colour mode keeps working.

## 5. Implementation plan (suggested phases, verify after each)

**Phase 1 — Tokens.** Replace the theme blocks in `globals.css` with the values from `kyu-appearance-themes.reference.css` (all 7 themes, both modes). Keep `:root` = Blueberry Sorbet light and the dark block = Blueberry Sorbet dark so the default needs no attribute. Add the new vars (`--hero-text`, `--hero-sub`, `--hero-numeral`, `--hero-dot`, `--hero-chip`, `--primary-text`, `--primary-hover`, `--focus-ring`, `--today-band`, `--course-N-*`, semantic `*-bg/*-border`, `--done*`) to `@theme` / Tailwind as needed. Keep the legacy `--course-baby-blue-*` etc. as aliases of slots 1–4 until consumers are migrated, then remove them.

**Phase 2 — Store & picker.** Extend `WorkspaceTheme` with `cobalt-porcelain`, `peach-cloud`, `citrus-bloom` (order as §2). Build the Settings options from one shared list (id, label, personality, swatches read from tokens) — no duplicated hex literals in the component. Fix G8 copy ("7 themes"), and make the "Active" badge show the selected theme name. Persist under the existing `qcu-workspace-theme` key; unknown stored values fall back to `blueberry-sorbet`.

**Phase 3 — Course colours follow the theme (G2/G3).** Rework `src/lib/course-pastels.ts` so each course resolves to a **slot index** and every class/hex it returns is a CSS var (`bg-[var(--course-3-bg)]`, etc.) instead of a fixed hex. Update the consumers listed in G2. Per-course colour customisation (`setCourseColor`) should store a slot index and offer the active theme's slots; migrate stored `AccentColor` values to slots (campus-blue→1, teal→2, violet→3, clay→4, graphite→5).

**Phase 4 — Theme owns primary (G4).** Make `--accent-primary / --accent-hover / --accent-subtle / --accent-subtle-border / --accent-text` resolve to the active theme's tokens (`--primary`, `--primary-hover`, `--today-band`, `--border`, `--link`) and remove the `[data-accent]` colour blocks. Keep `AccentColor` only as the legacy key that Phase 3 migrates to course slots; no visible control is removed (there is no accent picker in the UI). In the same phase, make the **Night** frame use the theme's tokens (`--sidebar-bg: var(--sidebar)`, `--sidebar-active-bg: var(--sidebar-active-bg-theme)` or equivalent, `--sidebar-btn`, `--sidebar-text`, `--sidebar-muted`, `--sidebar-border`, `--sidebar-card-bg` from the JSON) so the sidebar follows the theme; Quiet and Campus keep their behaviour but now inherit the theme primary.

**Phase 5 — Hero & hard-coded colours (G5/G6).** Hero uses `--today-hero` / `--hero-text` / `--hero-sub` / `--hero-numeral` / `--hero-dot` / `--hero-chip`. Replace hard-coded blues/emeralds/purples with tokens (primary, link, spot, today-band, course slots, semantic). Submission states 07 "Couldn't confirm" and 08 "Not eligible" keep their meaning via **semantic** tokens (warning / neutral), with the course identity shown by its slot.

**Phase 6 — Fix Blueberry values (G7)** per §6 once the Owner confirms.

## 6. Blueberry Sorbet: current repo vs spec

| Token | Repo now | Spec (canvas) | Likely cause |
|---|---|---|---|
| light `--primary` | `#3F5585` | `#3F55B5` | `B`→`8` slip |
| light `--today-hero` | `#415788` | `#3F55B5` | hero was changed to a muted navy; may be intentional |
| light `--link` | `#345BAD` | `#3A50AD` | slip |
| dark `--canvas` | `#0E1210` | `#0E121D` | slip (current value is greenish) |
| dark `--surface` | `#161829` | `#161B29` | slip |
| dark `--border` | `#2B2D40` | `#262D40` | slip |
| dark `--today-hero` | `#415788` | `#4157B8` | `B`→`8` slip |
| dark course baby blue | `#8088F2` | `#8DB8F2` | slip (current value is periwinkle, not baby blue) |
| dark course text | `#04060C` (all) | hue-tinted near-black per slot | simplification; both pass AA, spec tones are softer |

**Default instruction:** adopt the spec values. **Exception:** the muted light hero `#415788` may have been chosen on purpose in M-03/M-07 — ask the Owner before changing the hero; everything else in this table is a transcription fix. (Other themes' sidebar text/muted values in the repo are fine to keep; the JSON's sidebar text values are derived, not canvas-critical.)

## 7. Acceptance criteria

- Settings → Appearance lists **7 themes** in §2 order; Blueberry Sorbet is selected on a fresh profile; choice persists across reloads with no theme flash.
- Each theme renders correctly in **Light, Dark and System**, with token values identical to `kyu-appearance-tokens.json`.
- Switching theme recolours: canvas/surfaces, sidebar + selected nav, primary buttons, links, Today hero (incl. text colour), deadlines card badge, Next Up chips, This Week dots/chips/today band, Weekly Momentum, Latest Updates folders (tab, body, paper icon, footer), My Work, course pages, calendar, submission panel accents.
- In every dark theme the course folders/chips/events are visibly colourful with near-black text; no light text on pastel anywhere.
- No hard-coded hex or `bg-blue-*`-style course/brand colour remains in touched components (`grep` evidence).
- `pnpm tsc --noEmit` and ESLint exit 0; routes `/home`, `/settings`, `/work`, `/work/demo-*`, `/courses/*` return 200.
- Visual readback: screenshots of `/home` and `/settings` for all 7 themes x light/dark saved under `evidence/` (or a contact sheet), checked against the canvas.
- Personal Done never implies official submission; Mine / Official / Source states stay visually distinct.

## 8. Boundaries & stop conditions

- **Do not** change layout, typography, component structure, data/stores beyond theme + course-colour mapping, provider logic, or submission state machine behaviour.
- **Do not** push, merge, or deploy without the Owner's explicit go-ahead (AGENTS.md §7).
- **Stop and ask** (`MATERIAL_DECISION_REQUIRED`) before: removing or changing the Workspace Frame (Night / Quiet / Campus) or density controls; changing the Blueberry light hero; changing course-slot assignments shown in §2.
- If a token in the JSON fails contrast in the real UI (e.g. a component puts it on a different background), report the pair and propose the nearest passing value instead of guessing.
