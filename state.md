# Project State — QCU Academic Hub

**Last Updated:** 2026-11-09 (M-08 implemented)  
**Active Branch:** `UI-UX-Version-1`  
**Current Baseline Commit:** `1e0dd2e` (code at `f70464f`)  
**Governance:** `AGENTS.md` v4.0

---

## 1. Active Milestones

### M-01: Layered Folder Architectural Overhaul & Navigation Polish
- **Status:** `RELEASED` (`0b7ce81`)

### M-02: Assignment Detail Soft Architecture, Inline Submission State Machine & Production Sandbox Purge
- **Status:** `DEMO_READY`
- **Scope Completed:**
  1. **Structural Two-Column Grid:** Built responsive 65% / 35% layout (`lg:col-span-8` / `lg:col-span-4`) with clean gap spacing, replacing stacked rigid borders.
  2. **Soft Left Column Content & Single Source of Truth:**
     - Dynamic Course Tag pill with dedicated palette mappings (`bg-orange-100 text-orange-800` for PM, `bg-slate-200 text-slate-800` for OOP) next to `Assignment · [Source LMS]`.
     - High-contrast typography for Assignment Title with soft Calendar SVG pill (`Due Wed, Oct 28, 2026 · in 4 days`) and outlined `Open in [LMS]` button with `ExternalLink` SVG.
     - Unbordered native typography for coursework instructions on page background.
     - Borderless soft resource card (`bg-slate-50`) with dedicated resource icons and `ArrowUpRight` icon.
     - **Eradicated Local Progress Tracker:** Completely removed the redundant "Your progress" container (`To do` / `Done` segmented control) from `src/app/(student)/work/[itemId]/page.tsx`. The right-hand submission card is now the authoritative single source of truth for assignment status.
  3. **Right Column Submission Engine (Direction A: Ledger Flow):**
     - Focal white card (`bg-white rounded-2xl`) with premium diffused drop shadow (`shadow-xl shadow-slate-200/60`).
     - **Scaffolding Purged:** Deleted the prototype header bar (`LEDGER PROTOTYPE STATE MACHINE`) and the 01-09 state override buttons from `src/components/organisms/submission-panel.tsx`.
     - **Natural State Progression:**
       - `01_ready` (Dropzone) ↔ `02_file_selected` (Sample/selected file)
       - `02_file_selected` → "Submit to Google Classroom" → `03_review` (Summary details & account)
       - `03_review` → "Turn in now" → `04_turning_in` (4 progressive animated sub-tasks)
       - `04_turning_in` → Automatic transition upon completion → `05_receipt` (Verified receipt with solid green check icon & ledger record)
       - `05_receipt` → "Unsubmit in Classroom" → Cleanly resets to ready state.
     - **Edge Cases Binding Conditionally & Mapped Mock Payloads:**
       - `06_attached_not_turned_in`: Bound to `demo-dsa-301` (Needs attention, soft-amber warning, "Try turning in again" triggers turn-in sequence).
       - `07_couldnt_confirm`: Bound to `demo-pm-101`, title `Sprint 1 Backlog`, course `Project Management`, source `Google Classroom · Demo`. Inherits warm Clay wash (`bg-orange-50/80`), solid clay clock container (`bg-orange-100 text-orange-800`), orange track accent (`#ea580c`), and clay status pill (`bg-orange-100 text-orange-800`).
       - `08_not_eligible`: Bound to `demo-oop-201`, title `Portfolio Website Hosted Link`, course `Object Oriented Programming`, source `Google Classroom · Demo`. Monochromatic graphite tone, solid graphite status pill (`bg-slate-200 text-slate-800`), sleek dark-metallic action button (`bg-slate-900 text-white`), track omitted.
  4. **Clay & Graphite Premium Theme Mappings:**
     - **Clay Theme (Project Management / State 07):** Warm earthy terracotta tones, solid pill `bg-orange-100 text-orange-800`, soft clay wash `bg-orange-50/80`, node hex `#ea580c`.
     - **Graphite Theme (OOP / State 08):** Sleek dark-metallic slate tones, solid pill `bg-slate-200 text-slate-800`, soft graphite wash `bg-slate-100/80`, node hex `#64748b`.
  5. **Complete Eradication of "In Progress" State:**
     - Purged `PersonalProgress = "todo" | "done"` across types, mock data, and store contracts.
     - Removed "In progress" filters, pills, progress bar segments, and icon cycle states across all views.
  6. **Solid-Color Design System Expansion (My Work Page):**
     - Eliminated thin amber outlines from "Personal ≠ Official" warning notice; applied borderless solid amber wash (`bg-amber-50`), solid icon pill (`bg-amber-100 text-amber-600 rounded-full`), and contrast-optimized typography.
     - Removed all border utilities from Daily Timeline assignment cards; applied dynamic solid pastel fills with standardized diffused drop shadows.
  7. **Mini-Calendar Border Eradication & Solid-Fill Interactive States:**
     - Eradicated all structural borders, cell dividers, and outline rings from `CompactCalendar`.
     - Soft uniform spacing system (`grid grid-cols-7 gap-2 sm:gap-2.5 place-items-center`).
     - Solid-fill circular active state (`bg-[#2563EB] text-white font-bold rounded-full shadow-md shadow-blue-500/20`).

### M-03: Home Page Pixel-Perfect Rebuild (Composite Reference & Uploaded Calibration)
- **Status:** `DEMO_READY`
- **Reference Blueprints:** `Kyu — Home Composite & Remixes.pdf` & `media_1794168413964_98acb10e.png` & `media_1794168968358_6ace6d97.jpg` & `media_1794169916947_a0bf5986.jpg` & `media_1794169927058_4d5ccdf2.jpg`
- **Scope Completed:**
  1. **Phase 1: Section 1 — Hero & Stats (2 Columns: `grid-cols-1 lg:grid-cols-12 gap-6`):**
     - **Left Container (Greetings `lg:col-span-8`):** Straight 0-degree exact blueprint blue background (`bg-[#265DAD] text-white`), layered double-border pop effect (`border-4 border-white ring-1 ring-slate-300/80`), heavy drop shadow (`shadow-xl shadow-slate-300/60`), subtle radial gradient dotted pattern (`radial-gradient`), bold white `"Good evening, Alex."` typography, `"SAT OCT"` badge, top-right `"0 due today"` pill, and giant cropped solid-white `"24"` watermark (`text-[16rem] sm:text-[20rem] font-black text-white leading-none z-0`).
     - **Right Container (Stats `lg:col-span-4`):** Matching layered double-border pop effect and drop shadow (`border-4 border-white ring-1 ring-slate-300/80 shadow-xl shadow-slate-300/60 rounded-2xl bg-white p-6`), `"0 due today"` removed, grounded custom date-specific Calendar SVG (`CustomCalendarDateIcon` scaled to `w-12 h-12` with `#265DAD` header, white bottom half with date "01", and `drop-shadow-sm`) beside large bold count `3` and `"deadlines this week"`, and broken/dashed separators (`border-b border-dashed border-slate-200`) between deadline items.
  2. **Phase 2: Section 2 — Next Up (Horizontal 3-Card Grid: `grid-cols-1 md:grid-cols-3 gap-6`):**
     - Header: `"Next Up"`, uppercase `MARK DONE = YOUR CHECKLIST · DOESN'T SUBMIT`, and `View all work →`.
     - 3 horizontal cards with vertical flex direction (`flex-col justify-between`).
     - Content Flow: Course tag & due date at top → Title → LMS source.
     - **Bottom Button:** Full-width `"Mark done"` button positioned *below* the title and source at the bottom of the card.
     - State Integration: Synchronized with `useAcademicStore.updatePersonalProgress` and dynamic Weekly Momentum updates.
  3. **Phase 3: Section 3 — Calendar Strip (`lg:col-span-8 2xl:col-span-9`):**
     - White card (`bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden`).
     - Structured into 3 clear rows:
       - Row 1: 7-day horizontal header grid (`grid-cols-7 divide-x divide-slate-200/80`).
       - Row 2: Unified, unbroken, single continuous horizontal track line (`absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-slate-200`) across all 7 days without column divider interruptions.
       - Dynamic pastel dots with white rings (`ring-4 ring-white`): `bg-blue-400` for SAT 24 (Today) and MON 26 (NET101), `bg-emerald-400` for WED 28 (IM201), `bg-purple-400` for FRI 30 (DSA301), and `w-2 h-2 bg-slate-200` for Free days.
       - Row 3: Sub-cards grid (`grid-cols-7 divide-x divide-slate-200/80`) cleanly aligning "Today · free", "Free", and the 3 deadline task cards.
       - **Typography Polish:** Stripped `font-bold` and `font-semibold` from task titles and metadata, standardizing to `font-normal` (`text-slate-800` / `font-mono font-normal`) for an uncrowded, pristine presentation.
  4. **Phase 4: Section 3 — Weekly Momentum Card (`lg:col-span-4 2xl:col-span-3`):**
     - Sits flush alongside the calendar.
     - **Content Upscaling:** Scaled circular progress bar to `104px x 104px` with `strokeWidth=10`, bold centered `"0/3"` upscaled to `text-2xl font-black font-mono`, and accompanying status copy upscaled to `text-lg sm:text-xl font-black text-slate-900` (`3 left before Fri`) and `text-xs sm:text-sm` (`Personal checklist only`).
     - **Segmented Lines Eradication:** Retains clean bottom without redundant horizontal lines; vertically balanced layout (`my-auto py-5 gap-5`).
  5. **Phase 5: Section 4 — Latest Updates (Full Width):**
     - Placed across the very bottom, retaining the horizontal grid of solid-color skeuomorphic folder cards with document paper tabs and unread badges.

### M-04: Persistent Submission State Mappings & State 09 Purge
- **Status:** `DEMO_READY`
- **Scope Completed:**
  - Persistent demo initial states (`01_ready` for NET101, `05_receipt` for IM201, `06_attached_not_turned_in` for DSA301, `07_couldnt_confirm` for PM101, `08_not_eligible` for OOP201).
  - State 09 completely purged from codebase.
  - My Work official column aligned with solid-color status pills (`Not submitted`, `Turned in`, `Needs attention`, `Not confirmed`, `Submit in Classroom`).

### M-05: Home Page Pixel-Perfect Visual Calibration & Global Blueberry Sorbet Architecture
- **Status:** `DEMO_READY`
- **Reference Blueprints:**
  - `media_1794175845728_11aa5179.pdf` (Kyu Color and Type System: Blueberry Sorbet canonical default, Dark Mode near-black text `#04060C` on vivid course fills).
  - Attached User Annotations & Reference Crops (Image 1–6):
    - Image 1: Exact layout of This Week 7-day strip (SAT 24 blue wash, unbroken horizontal timeline with 7 centered dots, bottom day content cards) and Weekly Momentum (top accent indicator dot on progress donut, 4 bottom progress segment bars).
    - Image 2 & 3: User annotated callouts 1 (Hero container), 2 (Stats container header & 0 due today placement), 3 (This week bottom sub-cards & timeline), 4 (Weekly Momentum 4 progress bars).
    - Image 4 & 5: Exact reference for Greetings card and Deadlines summary card side-by-side with double-border pop effect (`border-[6px] border-white ring-1 ring-slate-200/80 shadow-2xl`), dotted background patterns, and watermark.
    - Image 6: High-resolution zoom of Custom Calendar Date Icon (`MON 26` with deep blue `#265DAD` header and bold white `MON`, crisp white bottom half with bold `26`, rounded corners, and drop shadow).
- **Scope Completed:**
  1. **Phase 1: Header Greetings Card (`lg:col-span-8`):**
     - Exact rich `#265DAD` blue background with subtle radial dotted pattern overlay.
     - Double-border pop effect: `rounded-3xl border-[6px] border-white ring-1 ring-slate-200/80 shadow-2xl shadow-blue-950/20`.
     - Top row: "SAT OCT" pill on left, "0 due today" pill on right.
     - High-contrast typography: "Good evening, Alex." + "Nothing due today. Next: Static Routing Activity, Monday.".
     - Giant solid white cropped "24" watermark in bottom right (`text-[15rem] sm:text-[18rem] font-black text-white leading-none`).
  2. **Phase 2: Deadlines Summary Card (`lg:col-span-4`):**
     - Pure white card with subtle dotted pattern overlay and matching double-border pop effect (`rounded-3xl border-[6px] border-white ring-1 ring-slate-200/80 shadow-2xl shadow-slate-200/80`).
     - Replaced calendar icon with custom `CustomCalendarDateIcon` exactly replicating Image 6 (`MON 26` with `#265DAD` header, white bottom body with bold `26`, `rounded-xl`, drop shadow).
     - Clean 3 deadline rows with colored vertical indicator bars (`bg-[#265DAD]`, `bg-[#059669]`, `bg-[#7C3AED]`), dashed separators, and relative times ("in 2 days" in `#265DAD`).
     - Removed redundant bottom footer.
  3. **Phase 3: This Week 7-Day Calendar Strip:**
     - Rounded container (`rounded-3xl bg-white border border-slate-200/80 shadow-sm overflow-hidden`).
     - SAT 24: soft blue wash (`bg-blue-50/50`), blue "SAT", big blue "24" (`text-blue-700`), and blue dot.
     - Single unbroken horizontal connecting line with 7 centered dots.
     - Bottom day content cards: Floating rounded cards for MON 26 (`bg-[#EEF4FE] border-[#D5E3FC]`), WED 28 (`bg-[#EDF9F3] border-[#CCEEDB]`), and FRI 30 (`bg-[#F6EEFA] border-[#E9D6F3]`), with clean "Today · free" and "Free" labels.
  4. **Phase 4: Weekly Momentum Card:**
     - Donut progress chart with green accent dot at 12 o'clock matching Image 1.
     - Upscaled ratio text "0/3" and status copy.
     - Added 4 horizontal segment progress bars (`grid grid-cols-4 gap-2 pt-4 border-t border-slate-100`) directly addressing Callout 4 in Image 3.
  5. **Phase 5: Global Blueberry Sorbet Color System & Settings Refactor:**
     - Extracted exact CSS tokens for Light and Dark modes into `globals.css`.
     - Scaffolding in `src/stores/theme-store.ts` for all 4 Kyu workspace themes (`Milkglass Mint`, `Lilac Soda`, `Blueberry Sorbet`, `Midnight Sundae`).
     - Refactored Section 2 in `src/app/(student)/settings/page.tsx` to "Workspace Theme" with theme preview swatches and checkmark indicator.

### M-06: Hardware-Accelerated 300ms Global Color & SVG Transitions
- **Status:** `DEMO_READY`
- **Scope Completed:**
  1. **Phase 1: Global Base Transitions:**
     - In `src/app/globals.css`, established universal transition rule on `html`, `body`, and foundational layout elements: `transition-property: background-color, border-color, color, fill, stroke; transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1); transition-duration: 300ms;`.
     - Preserved physical click/bounce animations by strictly excluding `transform` from the global rule.
     - Added accessibility safeguard for `prefers-reduced-motion: reduce` (sets transition-duration to 0ms).
  2. **Phase 2: Component-Level Smoothing & Contrast Alignment:**
     - Appended explicit `transition-colors duration-300` and dark mode token mappings (`dark:bg-surface`, `dark:border-border`, `dark:text-text-primary`) across AppShell, Header, Sidebar rail, Next Up cards, This Week calendar, and Settings Page.
     - Added `transition-colors duration-300` to course-specific pastel pills (`Baby blue`, `Orchid`, `Salmon`, `Mint`), enabling seamless background and text crossfading between modes.
  3. **Phase 3: SVG and Icon Fluidity:**
     - Applied `transition-property: fill, stroke, color, background-color, border-color; transition-duration: 300ms;` to all SVG, path, circle, rect, line, and text elements in `globals.css`.
     - Explicitly mapped `stroke-slate-100 dark:stroke-slate-800` and `transition-colors duration-300` to the circular momentum progress bar and the custom `CustomCalendarDateIcon` in the header summary card.

### M-07: Deep-Root Blueberry Sorbet CSS Variable Refactor & Home Calibration
- **Status:** `DEMO_READY`
- **Reference Blueprints:**
  - `media_1794175845728_11aa5179.pdf` (Blueberry Sorbet canonical specification: Light & Dark palettes).
  - Attached User Annotations & Calibration Images 1–6 (Image 1: This Week reference; Image 2 & 3: Annotated UI flaws; Image 4 & 5: Header composite cards reference; Image 6: Custom Calendar Date Icon).
- **Scope Completed:**
  1. **Phase 1: Tailwind Config & Variable Mapping:**
     - In `tailwind.config.ts`, bridged `darkMode: ["class", '[data-theme="dark"]']` and extended `colors` with `ground`, `canvas`, `surface`, `sidebar`, `hero`, `primary`, `textPrimary`, `textSecondary`, `textTertiary`, `border`, `link`.
     - In `src/app/globals.css`, matched `@theme` definitions and `:root` / `[data-theme="dark"]` tokens.
  2. **Phase 2: Eradicate Hardcoded Colors (The Purge):**
     - **Global AppShell:** Replaced `bg-white` and `bg-slate-50` with `bg-canvas text-textPrimary` and `border-border`.
     - **Header Component:** Replaced white background with `bg-surface/95 text-textPrimary border-border`. Breadcrumbs mapped to `textPrimary`, `textSecondary`, `textTertiary`.
     - **Hero Banner:** Greetings Card mapped to `bg-hero` (`#415788`) with double-border pop effect (`border-[6px] border-surface ring-1 ring-border shadow-2xl`), subtle dotted background pattern, top-left "SAT OCT" pill, top-right "0 due today" pill, and solid white cropped "24" watermark.
     - **Deadlines Card:** Replaced background with `bg-surface border-surface ring-border`; custom `CustomCalendarDateIcon` with `bg-hero` header and `bg-surface` body; 3 deadline rows mapped to `textPrimary`, `textSecondary`, `textTertiary`, `divide-border`.
     - **Next Up Section & Cards:** Containers converted to `bg-surface border-border`, titles to `text-textPrimary hover:text-primary`, subtitles and due labels to `text-textSecondary`, "Mark done" buttons to `bg-canvas hover:bg-ground border-border`.
     - **This Week Section:** Restructured 7-day calendar into uninterrupted vertical columns with continuous `divide-x divide-border` dividers; unbroken horizontal timeline intersecting at top; day content cards with stacked metadata and assignments; Weekly Momentum card with donut indicator dot and 4 bottom segment progress bars.
     - **Latest Updates:** Container and folder tabs mapped to `textPrimary`, `textSecondary`, `textTertiary`, `bg-surface`, `bg-canvas`, `border-border`.
     - **Settings Page:** All 6 sections and 3 tabs purged of hardcoded colors and mapped to `textPrimary`, `textSecondary`, `textTertiary`, `bg-surface`, `bg-canvas`, `border-border`.
  3. **Phase 3: Dark Mode Root Provider Fix:**
     - Updated `src/stores/theme-store.ts` (`applyThemeToDOM`) and `src/components/theme-provider.tsx` to dynamically attach `.dark` and `data-theme="dark"` to both `<html>` (`documentElement`) and `<body>`.
     - Inlined theme initializer script in `src/app/layout.tsx` to prevent theme flashing on load.
  4. **Phase 4: Typography Color Standardization:**
     - Standard body text & headers: `text-textPrimary`.
     - Secondary text: `text-textSecondary`.
     - Muted/tertiary text: `text-textTertiary`.
     - Zero hardcoded gray/slate utilities in active components.

### M-08: Kyu Appearance Theme System (7 Themes x Light/Dark)
- **Status:** `DEMO_READY` — implemented 2026-11-09 (colour only); awaiting Owner visual acceptance.
- **Record:** [`docs/design/appearance/M-08_IMPLEMENTATION_RECORD.md`](docs/design/appearance/M-08_IMPLEMENTATION_RECORD.md) — artifact authority, 61 corrected token values, G1–G9 closure, verification.
- **Decision:** [ADR-004](docs/decisions/ADR-004_2026-11-09_APPEARANCE_THEME_SYSTEM.md) — Cobalt Porcelain, Milkglass Mint, Lilac Soda, Peach Cloud, **Blueberry Sorbet (default)**, Citrus Bloom, Midnight Sundae; all selectable in Settings → Appearance; colour is the only variable.
- **Handoff (read first):** [`docs/design/appearance/KYU_APPEARANCE_THEMES_HANDOFF_v1.0.md`](docs/design/appearance/KYU_APPEARANCE_THEMES_HANDOFF_v1.0.md)
- **Canonical tokens:** [`kyu-appearance-tokens.json`](docs/design/appearance/kyu-appearance-tokens.json) · reference CSS [`kyu-appearance-themes.reference.css`](docs/design/appearance/kyu-appearance-themes.reference.css)
- **Evidence:** computed contrast of token pairs, 682 pairs / 0 failures — [`evidence/appearance-tokens-contrast-2026-11-09.json`](evidence/appearance-tokens-contrast-2026-11-09.json). Runtime: live cascade readback 840/840 tokens match the canvas engine (7 themes × 2 modes); rendered captures in [`evidence/appearance-m08-2026-11-09/`](evidence/appearance-m08-2026-11-09/).
- **G1–G9:** closed (see record §3). Blueberry light hero set to the artifact `#3F55B5` per Owner confirmation. Tokens regenerate with `node scripts/appearance/build-themes.cjs`; `node scripts/appearance/diff-tokens.cjs` proves JSON = canvas.
- **Follow-up:** animations audited against `96bc4a3` and restored; colour-mode hydration error fixed (record §5).
- **Not verified:** image-diff overlay against the canvas boards, Safari/Firefox, mobile widths beyond a glance at Home.

---

## 2. Verification Log
- **TypeScript:** `pnpm tsc --noEmit` -> Exit Code 0 (clean, 0 errors).
- **ESLint:** All touched files (`globals.css`, `app-shell.tsx`, `header.tsx`, `home/page.tsx`, `settings/page.tsx`, `this-week-section.tsx`, `this-week-summary-card.tsx`, `next-up-section.tsx`, `next-up-card.tsx`, `latest-updates.tsx`, `theme-store.ts`, `tailwind.config.ts`) -> Exit Code 0 (0 errors, 0 warnings).
- **Runtime HTTP Status (All 200 OK):**
  - `http://localhost:3000/home` -> 200 OK.
  - `http://localhost:3000/settings` -> 200 OK.
  - `http://localhost:3000/work` -> 200 OK.
- **Dev Server:** Active on `http://localhost:3000` (Next.js Turbopack).

---

## 3. Session Continuity & Next Steps
- **Branch:** `UI-UX-Version-1`
- **Last checkpoint:** [`checkpoints/checkpoint-UI-UX-SPRINT-03-APPEARANCE-HANDOFF.md`](checkpoints/checkpoint-UI-UX-SPRINT-03-APPEARANCE-HANDOFF.md)
- **Next action:** Owner and Mae review M-08 visually (all 7 themes, Light/Dark) against the canvas and accept or list adjustments. Sprint 02 work (M-02…M-07) remains `DEMO_READY` for review.
- **Local run note:** dependencies on this machine were installed from WSL; start the dev server from WSL (`node node_modules/next/dist/bin/next dev`). On a native Windows machine (Mae), run `pnpm install` then `pnpm dev` as usual — the change contains no WSL-specific code.
