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

### M-12: Settings Layout Polish, Workspace Frame Relocation, Pagination & Column Balance
- **Status:** `DEMO_READY` — implemented 2026-11-09
- **Scope Completed:**
  1. **Workspace Frame Relocation & DOM Cleanup:** Removed redundant "Workspace frame" text group from DOM; relocated segmented control (`Night | Quiet | Campus`) to top-right of "Color mode" header.
  2. **Course Folders Pagination:** Clamped display to max 3 rows at a time with clean, centered pagination controls (`< Prev`, page numbers, `Next >`).
  3. **Folder & Wheel Iconography Polish:** Upgraded folder icons to circular pods with solid `SoftFolderIcon` styled with dynamic hue-matching shades via `calculateFolderIconColor`. Replaced old wagon wheel with [`SoftColorWheelIcon`](src/components/atoms/soft-color-wheel-icon.tsx) — a true 6-sector chromatic rainbow spectrum wheel with 360° hover spin.
  4. **Column Balancing & Brand Logos:** Relocated "What each status means" to the left column under Personal Data Retention to balance heights; replaced text badges with official Google Classroom and Microsoft Teams vector logos inside white micro-cards.
- **Verification Evidence:**
  - TypeScript: `pnpm tsc --noEmit` -> Exit Code 0.
  - Visual Evidence: [`evidence/appearance-refinements-page1.png`](evidence/appearance-refinements-page1.png), [`evidence/account-connections-balanced.png`](evidence/account-connections-balanced.png).

### M-13: Course Folder Customizer Real-Time Color Derivation & Manual Override Protection
- **Status:** `DEMO_READY` — implemented 2026-11-09
- **Scope Completed:**
  1. **Real-Time Color Derivation (`useEffect` with 50ms Debounce):**
     - Implemented `useEffect` hook listening to `layer1` changes that automatically derives and updates the 2nd Layer (Back Layer) via `calculateBackLayer(layer1)` and 3rd Layer (Text Color) via `calculateTextColor(layer1)`.
     - Debounced by 50ms to ensure lag-free, 60fps performance during continuous canvas wheel dragging.
  2. **Manual Override Protection & Sync Locks:**
     - Introduced `isAutoSyncing` state tracking `{ layer2: boolean, layer3: boolean }` initialized to `{ layer2: true, layer3: true }`.
     - When a user manually inputs a hex value for Layer 2 or Layer 3, its sync lock immediately flips to `false` (displaying a "Manual" badge), preventing subsequent color wheel drags from overwriting the manual choice.
     - Connected the "Reset" buttons to restore `isAutoSyncing.layerX = true` and immediately re-trigger the automated derivation.
  3. **Live Preview Real-Time Synchronization:**
     - Verified that the 3D physical folder SVG and course code chip inside the "LIVE PREVIEW" container immediately reflect the auto-derived and manually overridden layers in real time.
- **Verification Evidence:**
  - TypeScript: `pnpm tsc --noEmit` -> Exit Code 0 (clean, 0 errors).
  - Runtime CDP Automated Test (`scratch/verify-auto-sync.cjs`):
    - Initial State: `layer1: #C8DDF8`, `layer2: #72AAF2`, `layer3: #0F172A`, badges: `['Auto-sync', 'Auto-sync']`.
    - Auto-Sync Reaction on `#10B981`: `layer2 -> #3EE7AF`, `layer3 -> #FFFFFF`, SVG fills updated immediately.
    - Manual Override Protection: Layer 2 manually set to `#FF00FF`, Layer 1 changed to `#F59E0B` -> Layer 2 remained `#FF00FF` with `['Manual', 'Auto-sync']` badge, while Layer 3 auto-derived to `#0F172A`.
    - Reset Restoration: Reset button clicked -> Layer 2 recalculated to `#A36702` matching `#F59E0B` with `['Auto-sync', 'Auto-sync']`.
  - Visual Screenshots:
    - [`evidence/customizer-auto-sync.png`](evidence/customizer-auto-sync.png)
    - [`evidence/customizer-reset-restored.png`](evidence/customizer-reset-restored.png)

### M-14: Global Viewport Lock, Scrollable Content Isolation & Premium Custom Scrollbar
- **Status:** `DEMO_READY` — implemented 2026-11-09
- **Scope Completed:**
  1. **Phase 1: Global Viewport Lock:**
     - Enforced `h-screen w-screen overflow-hidden` on `<html>` and `<body>` in [`src/app/layout.tsx`](src/app/layout.tsx) and outer shell container in [`src/components/organisms/app-shell/app-shell.tsx`](src/components/organisms/app-shell/app-shell.tsx).
     - Confirmed browser window (`window.scrollY`) physically never scrolls (`scrollY === 0`).
  2. **Phase 2: Scrollable Content Container Isolation:**
     - Verified left sidebar (`Sidebar`) is structurally locked with fixed positioning and independent drawer scrolling.
     - Isolated the right-hand master content card with `flex-1 h-full min-w-0 overflow-y-auto` so it scrolls independently.
     - Pinned `<Header>` inside this container with `sticky top-0 z-20 bg-canvas/95 backdrop-blur-md` so breadcrumbs and search bar remain fixed during scroll.
     - Removed redundant `overflow-y-auto` from `<main>` to eliminate double-scroll containers.
  3. **Phase 3: Custom Scrollbar Injection:**
     - Injected slim, rounded webkit scrollbar utilities (`[&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-slate-300/50 dark:[&::-webkit-scrollbar-thumb]:bg-slate-600/50 hover:[&::-webkit-scrollbar-thumb]:bg-slate-400/80 rounded-full`).
     - Added `.custom-scrollbar` utility in [`src/app/globals.css`](src/app/globals.css) with Firefox `scrollbar-width: thin` and `scrollbar-color` fallbacks.
- **Verification Evidence:**
  - TypeScript: `pnpm tsc --noEmit` -> Exit Code 0 (clean, 0 errors).
  - Runtime CDP Automated Test (`scratch/verify-viewport-scrollbar.cjs`):
    - Initial Layout: `htmlOverflow: 'hidden'`, `bodyOverflow: 'hidden'`, `windowScrollY: 0`, `isScrollable: true`, `headerPosition: 'sticky'`, `headerTop: 13px`.
    - After 400px Scroll: `windowScrollY: 0` (window locked), `containerScrollTop: 395px` (smooth content scroll), `headerRect.top: 13px` (header firmly pinned).
  - Visual Screenshot: [`evidence/viewport-locked-scrollbar.png`](evidence/viewport-locked-scrollbar.png).

### M-15: Mobile Responsiveness Overhaul, Floating Glassmorphic Navigation, Mobile Submission Sheet, Search Bar Outside-Click & Kyu AI Assistant Widget
- **Status:** `DEMO_READY` — implemented 2026-11-09
- **Scope Completed:**
  1. **Phase 1: Global Responsiveness & 2-Column Course Grid:**
     - Overhauled [`src/app/(student)/courses/page.tsx`](src/app/(student)/courses/page.tsx) grid to `grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4` (strictly max 2 folders per row on mobile screens).
     - Scaled folder tabs, paper depths, padding, typography (`text-base sm:text-2xl font-black truncate`), and pills in [`src/components/molecules/course-card.tsx`](src/components/molecules/course-card.tsx) to prevent clipping.
     - Injected `overflow-x-auto` on work table in [`src/components/organisms/work-list.tsx`](src/components/organisms/work-list.tsx) and 7-day strip in [`src/components/organisms/this-week-section.tsx`](src/components/organisms/this-week-section.tsx) with `break-words` on titles.
  2. **Phase 2: Floating Animated Bottom Navigation (Mobile):**
     - Transformed [`src/components/organisms/app-shell/bottom-nav.tsx`](src/components/organisms/app-shell/bottom-nav.tsx) into a fixed floating glassmorphic container: `fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-1 px-3 py-2 rounded-full backdrop-blur-md bg-sidebar/90 shadow-2xl border border-white/10 select-none md:hidden`.
     - Integrated animated active highlight pill that fluidly slides behind the selected icon (`transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]`).
     - Added `pb-28 md:pb-8` to `<main>` in `app-shell.tsx` to provide generous clearance above the floating pill.
  3. **Phase 3: Mobile Submission Flow (Bottom Sheet):**
     - Relocated primary submission action to a prominent button in the upper-right corner of the mobile header on [`src/app/(student)/work/[itemId]/page.tsx`](src/app/(student)/work/[itemId]/page.tsx).
     - Connected button to a sliding bottom sheet (`fixed inset-x-0 bottom-0 z-50 max-h-[88vh] rounded-t-3xl bg-surface border-t border-border shadow-2xl`) with top drag-handle indicator and animated backdrop blur. Embedded the full `SubmissionPanel` state machine inside the sheet on mobile viewports.
  4. **Phase 4: Search Bar Click-Outside Logic:**
     - Added `useRef` container anchor and `mousedown` event listener to [`src/components/organisms/search-dialog.tsx`](src/components/organisms/search-dialog.tsx), ensuring clicks outside the search container immediately dismiss the search dialog.
     - Maintained uninterrupted input typing state and autofocus.
  5. **Phase 5: "Kyu" AI Assistant Widget:**
     - Created a global Floating Action Button (FAB) at `fixed bottom-4 right-4 md:bottom-8 md:right-8 z-[60]` styled with Blueberry Sorbet primary accent and subtle pulsing ring animation.
     - **Desktop:** Clicking FAB opens compact hovering chatbox card anchored to bottom right (`hidden md:flex absolute bottom-16 right-0 w-80 h-96 rounded-2xl shadow-2xl bg-surface border border-border`).
     - **Mobile:** Clicking FAB overrides small card and slides up large bottom-sheet chat interface (`h-[88vh] rounded-t-3xl bg-surface border-t border-border shadow-2xl`) with drag-handle indicator and expanded typing space.
- **Verification Evidence:**
  - TypeScript: `pnpm tsc --noEmit` -> Exit Code 0 (clean, 0 errors).
  - Runtime CDP Automated Test (`scratch/verify-mobile-and-features.cjs`):
    - Mobile Viewport (390 x 844): `gridFound: true, cardCount: 6, firstCardWidth: 216px` (2 folders per row verified).
    - Floating Bottom Nav: `bottomNavFound: true, bottomNavClasses: 'fixed bottom-6 left-1/2 -translate-x-1/2 ... md:hidden'`.
    - Mobile Submit Flow: `submitBtnClick: { clicked: true }, sheetOpen: true, hasDragHandle: true`.
    - Mobile Kyu Sheet: `kyuSheetOpen: true, inputFound: true`.
    - Desktop Viewport (1440 x 900): `searchOpen: true -> click outside -> isSearchClosed: true`.
    - Desktop Kyu Card: `cardOpen: true, cardRect: { width: 320, height: 384 }`.
  - Visual Screenshots:
    - [`evidence/mobile-courses-2cols.png`](evidence/mobile-courses-2cols.png)
    - [`evidence/mobile-submission-bottom-sheet.png`](evidence/mobile-submission-bottom-sheet.png)
    - [`evidence/mobile-kyu-sheet.png`](evidence/mobile-kyu-sheet.png)
    - [`evidence/desktop-kyu-card.png`](evidence/desktop-kyu-card.png).

### M-16: Responsive Table-to-Card Architecture on My Work Dashboard
- **Status:** `DEMO_READY`
- **Scope Completed:**
  1. **Break Table Display on Mobile:** `<table>` transforms to `block w-full md:table` on `<md` screens. Table header `<thead>` is hidden on mobile (`hidden md:table-header-group`) and only appears on desktop.
  2. **Mobile Row Cards:** `<tbody>` is `block md:table-row-group`. Each row `<tr>` renders as an individual card on mobile: `block md:table-row bg-surface border border-border md:border-none rounded-xl md:rounded-none mb-3 md:mb-0 p-4 md:px-0 md:py-0 shadow-xs md:shadow-none hover:bg-canvas/70 transition-colors cursor-pointer group`.
  3. **Mobile Data Hierarchy & Horizontal Status Pill Grouping:**
     - Top row: Assignment title and Course code pill side-by-side with `flex justify-between items-start gap-2.5`.
     - Middle row: LMS Provider logo/name on left, Due date on right (`md:hidden text-right shrink-0`).
     - Bottom row: Side-by-side status pill row with `flex flex-row flex-wrap gap-3 items-center justify-between border-t border-border/70 pt-3 mt-3 md:border-none md:mt-0 md:pt-0`, cleanly displaying Personal and Official pills with zero text collision or horizontal overflow.
- **Verification Evidence:**
  - TypeScript: `pnpm tsc --noEmit` -> Exit Code 0 (clean, 0 errors).
  - Runtime CDP Automated Test (`scratch/verify-table-to-card.cjs`):
    - Mobile (390 x 844): `tableDisplay: block`, `theadDisplay: none`, `tbodyDisplay: block`, `firstRowDisplay: block`, `firstRowBorder: 1px`, `firstRowBorderRadius: 16px`, `cellCount: 6`, `mobileBottomRowFound: true`.
    - Desktop (1440 x 900): `tableDisplay: table`, `theadDisplay: table-header-group`, `tbodyDisplay: table-row-group`, `firstRowDisplay: table-row`, `headerCellCount: 5`.
  - Visual Screenshots:
    - [`evidence/mobile-work-table-to-card.png`](evidence/mobile-work-table-to-card.png)
    - [`evidence/desktop-work-table.png`](evidence/desktop-work-table.png).

### M-17: Settings Spatial Balance, Course Folder Harmonious Palette, Chromatic Wheel & Platform Cards
- **Status:** `DEMO_READY`
- **Scope Completed:**
  1. **Account & Connections Column Balance:** Relocated the "What each status means" legend into the left column immediately beneath "Personal Data Retention", perfectly eliminating the dead space on the left and matching the height of the right-hand "Connected Platforms" column (~678px vs ~611px). Secondary actions ("Import from a file" and "Your files stay where they are") sit flush across the base.
  2. **Course Folder Color Harmony:** Dynamically derives folder icon tones (`calculateFolderIconColor`) matching the course's active pastel hue family with deep, rich saturation and lightness (e.g., `#094DA5` for Blue, `#5309A5` for Purple, `#A55C09` for Orange) instead of static slate.
  3. **Chromatic Color Wheel SVG Icon:** Replaced the legacy spoke wheel with a calibrated 6-sector chromatic spectrum SVG icon (`SoftColorWheelIcon`) featuring micro-gap sector dividers, a central hub aperture, and a smooth 360-degree rotation hover micro-interaction (`group-hover:rotate-[360deg] group-hover:scale-110`).
  4. **Connected LMS Platform Brand Cards:** Upgraded Google Classroom and Microsoft Teams cards with authentic SVG logos encased in crisp white rounded badges with subtle borders and drop shadows (`bg-white border border-slate-200/80 shadow-2xs`).
- **Verification Evidence:**
  - TypeScript: `pnpm tsc --noEmit` -> Exit Code 0 (clean, 0 errors).
  - Runtime CDP Inspection (`scratch/inspect-dom.cjs` & `scratch/check-current-settings.cjs`):
    - Left Column: `Academic Identity`, `Personal Data Retention`, and `What each status means` (Height: 677.8px).
    - Right Column: `Connected Platforms`, `Google Classroom`, and `Microsoft Teams for Education` (Height: 611.1px).
    - Course Folders: Paginated 3 per page with chromatic rotating wheel triggers and color-matched folder icons.
  - Visual Screenshots:
    - [`evidence/settings-account-connections-balanced-verified.png`](evidence/settings-account-connections-balanced-verified.png)
    - [`evidence/settings-appearance-verified.png`](evidence/settings-appearance-verified.png).

### M-18: Interactive Sliding Curved Cutout Mobile Bottom Navigation (Framer Motion)
- **Status:** `DEMO_READY`
- **Scope Completed:**
  1. **Phase 1: Mobile-Only Container Setup:**
     - Left sidebar rail remains physically hidden on mobile viewports (`hidden md:flex`).
     - Built [`MobileNavBar`](src/components/organisms/app-shell/mobile-nav-bar.tsx) and mounted it at the root layout shell level, locked to the viewport base: `fixed bottom-0 left-0 w-full h-16 bg-surface md:hidden z-50 rounded-t-2xl shadow-[0_-10px_40px_rgba(0,0,0,0.1)]`.
     - Navigation items configured: Home (`/home`), My Work (`/work`), Courses (`/courses`), Settings (`/settings`). State manages active index synchronized with Next.js navigation and instantaneous user click interactions.
     - Kyu AI FAB elevated to `bottom-20 md:bottom-8` to ensure clear separation and zero overlap on mobile viewports.
  2. **Phase 2: Framer Motion Sliding Cutout Illusion:**
     - Built a sliding circular indicator container driven by `<motion.div>` with horizontal translation derived from `tabWidth` / `activeIndex * 100%`.
     - Fluid spring physics: `type: "spring", stiffness: 300, damping: 30`.
     - Elevated bubble (`w-14 h-14 bg-primary border-[5px] border-canvas shadow-lg shadow-primary/30 -top-6`) with concave liquid cutout curved wing SVGs attached on left and right shoulders (`fill-surface`), recreating the liquid dipping cutout effect from the reference animation.
  3. **Phase 3: Active Icon Elevation & Translation:**
     - Wrapped each tab icon in `<motion.div>` with synchronized spring animation.
     - Active state: translates vertically upwards (`animate={{ y: -24, scale: 1.12 }}`) directly into the center of the primary bubble and switches to crisp solid white (`text-white`).
     - Inactive state: rests in the center of the bar (`animate={{ y: 0, scale: 1 }}`) in muted tertiary text color (`text-textTertiary`).
  4. **Phase 4: Text Label Transition:**
     - When active, text label animates into the space below the elevated bubble (`animate={{ opacity: 1, y: 12 }}`) in primary accent typography (`text-primary font-bold text-[11px]`).
     - When inactive, fades and slides down (`animate={{ opacity: 0, y: 20 }}`).
- **Verification Evidence:**
  - TypeScript: `pnpm tsc --noEmit` -> Exit Code 0 (clean, 0 errors).
  - Runtime CDP Automated Test (`scratch/verify-curved-cutout-nav.cjs` & `scratch/verify-desktop-mode.cjs`):
    - Mobile Viewport (390 x 844): `found: true, navRect: { height: 64, width: 500 }, linkCount: 4, hasBubble: true, wingsCount: 2`.
    - Tab 1 Click ("My Work"): `bubbleCenter: 187.5, workCenter: 187.5, alignmentDiffPx: 0, isCentered: true`.
    - Tab 2 Click ("Courses"): `bubbleCenter: 312.5, coursesCenter: 312.5, alignmentDiffPx: 0, isCentered: true`.
    - Desktop Viewport (1440 x 900): `windowWidth: 1424, navDisplay: 'none', isNavHiddenOnDesktop: true, sidebarDisplay: 'flex', isSidebarVisibleOnDesktop: true`.
  - Visual Screenshots:
    - [`evidence/mobile-cutout-nav-home.png`](evidence/mobile-cutout-nav-home.png)
    - [`evidence/mobile-cutout-nav-work.png`](evidence/mobile-cutout-nav-work.png)
    - [`evidence/mobile-cutout-nav-courses.png`](evidence/mobile-cutout-nav-courses.png).

### M-19: Kyu AI Assistant Widget Desktop Expansion & Inline Wrapping Chat Suggestions
- **Status:** `DEMO_READY`
- **Scope Completed:**
  1. **Phase 1: Vertical Expansion (Desktop):**
     - Scaled desktop floating chatbox container from cramped `h-96` (384px) to expansive `h-[36rem]` (576px) and width `w-96` (384px) in [`src/components/organisms/ai-drawer.tsx`](src/components/organisms/ai-drawer.tsx).
     - Preserved mobile full-sheet layout (`h-[88vh] rounded-t-3xl`) with top drag handle indicator.
  2. **Phase 2: Eradicate Horizontal Scrolling:**
     - Completely eliminated the intermediate horizontal scrollbar wrapper and pill container (`.overflow-x-auto`) from between the chat stream and input form.
     - Input form now sits flush with clean padding and focused elevation.
  3. **Phase 3: Inline Chat Suggestions:**
     - Relocated suggestion prompts directly inside the scrollable message stream, immediately following Kyu's initial greeting message.
     - Enclosed suggestion chips in `flex flex-wrap gap-2 mt-2`, eliminating horizontal scroll truncation.
     - Styled as interactive chat bubbles with Blueberry Sorbet tokens: `text-xs border border-primary/50 text-primary bg-primary/5 hover:bg-primary hover:text-white rounded-full px-3.5 py-1.5 transition-all duration-200 cursor-pointer shadow-2xs font-medium text-left active:scale-95 flex items-center gap-1.5`.
     - Clicking any suggestion instantly submits the query (`handleSendMessage(queryText)`), appending the user's message and triggering Kyu's intelligent synthesis.
- **Verification Evidence:**
  - TypeScript: `pnpm tsc --noEmit` -> Exit Code 0 (clean, 0 errors).
  - Runtime CDP Automated Test (`scratch/verify-kyu-refinements.cjs` & `scratch/verify-mobile-kyu.cjs`):
    - Desktop Viewport (1440 x 900): `width: 384px, height: 576px, isTallerThanOld: true, hasOldHorizontalScrollbar: false, suggestionCount: 6, isFlexWrap: true`.
    - Interaction Click Verification: Clicked "What's due this week?" -> `messageCount: 3` (Initial greeting -> User query -> Kyu schedule reply verified).
    - Mobile Viewport (390 x 844): `hasBottomSheet: true, sheetHeight: 615px, hasOldHorizontalScrollbar: false, buttonCount: 8`.
  - Visual Screenshots:
    - [`evidence/desktop-kyu-expanded.png`](evidence/desktop-kyu-expanded.png)
    - [`evidence/desktop-kyu-response.png`](evidence/desktop-kyu-response.png)
    - [`evidence/mobile-kyu-expanded.png`](evidence/mobile-kyu-expanded.png).

### M-20: Automatic Smooth Scroll-to-Bottom Mechanism for Kyu AI Assistant
- **Status:** `DEMO_READY`
- **Scope Completed:**
  1. **Phase 1: Reference Initialization:**
     - Initialized `messagesEndRef = useRef<HTMLDivElement>(null)` and `mobileEndRef = useRef<HTMLDivElement>(null)` in [`src/components/organisms/ai-drawer.tsx`](src/components/organisms/ai-drawer.tsx) to prevent mobile/desktop dual-mount ref collision.
     - Injected bottom anchor element `<div ref={isMobileView ? mobileEndRef : messagesEndRef} className="h-1" />` at the bottom of the scrollable message stream.
  2. **Phase 2: Scroll Behavior Logic:**
     - Created `scrollToBottom` helper function utilizing standard DOM physics: `messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })` and `mobileEndRef.current?.scrollIntoView({ behavior: "smooth" })`.
  3. **Phase 3: State Dependency Binding & DOM Paint Synchronization:**
     - Implemented `useEffect` listening to `[messages, isTyping, aiDrawerOpen]`.
     - Wrapped invocation in a `setTimeout(..., 50)` with cleanup timer to guarantee the DOM has completely painted newly appended message nodes, streaming bubbles, or typing bounce indicators before executing the smooth scroll.
- **Verification Evidence:**
  - TypeScript: `pnpm tsc --noEmit` -> Exit Code 0 (clean, 0 errors).
  - Runtime CDP Automated Test (`scratch/verify-auto-scroll.cjs`):
    - Initial State: `hasEndRefDiv: true, scrollTop: 126px, scrollHeight: 552px`.
    - Message 1 (Inline Suggestion Click): `scrollTop: 512px, scrollHeight: 937px, isAtBottom: true, endDivVisibleInView: true`.
    - Message 2 (Input Query Submit): `scrollTop: 955px, scrollHeight: 1381px, isAtBottom: true, endDivVisibleInView: true`.
  - Visual Screenshots:
    - [`evidence/kyu-autoscroll-1.png`](evidence/kyu-autoscroll-1.png) (Anchored to bottom after first response)
    - [`evidence/kyu-autoscroll-2.png`](evidence/kyu-autoscroll-2.png) (Anchored to bottom after subsequent conversational replies).

### M-21: Mobile Courses UI Polish (Contained Wrapping Filter Bar & Elevated Breathable Folders)
- **Status:** `DEMO_READY`
- **Scope Completed:**
  1. **Phase 1: LMS Filter Sizing & Wrapping (Mobile Fix):**
     - Completely stripped out `overflow-x-auto`, `whitespace-nowrap`, and `no-scrollbar` from the Courses filter container in [`src/app/(student)/courses/page.tsx`](src/app/(student)/courses/page.tsx).
     - Applied `flex flex-wrap gap-2 w-full md:w-auto` so the filter buttons wrap cleanly on narrow screens without horizontal overflow or off-screen truncation.
     - Scaled mobile typography to `text-[11px] md:text-sm` and padding to `px-2.5 py-1.5 md:px-4 md:py-2`.
     - Scaled numeric indicator badges proportionally to `h-4 w-4 text-[9px] font-bold shrink-0`.
  2. **Phase 2: Subtle Elevation (Drop Shadow):**
     - Applied soft, non-intrusive drop shadow to separate folders from the canvas: `shadow-md shadow-slate-200/50` on folder body and front pocket in [`src/components/molecules/course-card.tsx`](src/components/molecules/course-card.tsx).
     - Dark Mode Adaptation: Cleanly transitions to `dark:shadow-none dark:border dark:border-white/10`, preserving obsidian contrast without muddy drop shadows.
  3. **Phase 3: Internal Padding Expansion:**
     - Expanded internal folder pocket padding from `p-3.5` to `p-4 sm:p-5 md:p-6`.
     - Added `space-y-1` vertical margin between course code/primary title and secondary title.
     - Added `truncate` to `primaryTitle` and `secondaryTitle` to handle longer names like "Information Management" gracefully.
  4. **Phase 4: External Grid Spacing:**
     - Increased 2-column mobile folder grid gap from `gap-3` to `gap-4 sm:gap-5` to give shadows space to breathe without bleeding.
     - Updated [`src/components/layouts/page-container.tsx`](src/components/layouts/page-container.tsx) to provide standard `px-4 sm:px-6 md:px-10` horizontal padding on mobile.
- **Verification Evidence:**
  - TypeScript: `pnpm tsc --noEmit` -> Exit Code 0 (clean, 0 errors).
  - Runtime CDP Automated Test (`scratch/verify-courses-mobile.cjs`):
    - Filter Bar: `flexWrap: "wrap", overflowX: "visible", hasHorizontalOverflow: false`.
    - Button Metrics: `fontSize: "11px", padding: 10px, badgeSize: 16px, badgeFontSize: "9px"`.
    - Folder Geometry: `padding: "16px" (p-4), boxShadow: "shadow-md shadow-slate-200/50" (Light Mode), border: "1px border-white/10" & shadow: "none" (Dark Mode)`.
  - Visual Screenshots:
    - [`evidence/mobile-courses-refinements.png`](evidence/mobile-courses-refinements.png) (Light Mode: Contained filters, breathable 2-col folders)
    - [`evidence/mobile-courses-refinements-dark.png`](evidence/mobile-courses-refinements-dark.png) (Dark Mode: Clean stroke separation, zero muddy shadows).

### M-22: Sidebar Rail Cleanup (Redundant AI Assistant Button Removal)
- **Status:** `DEMO_READY`
- **Scope Completed:**
  - Removed the redundant "Ask AI Assistant" sparkle button from the far-left desktop app rail in [`src/components/organisms/app-shell/sidebar.tsx`](src/components/organisms/app-shell/sidebar.tsx).
  - The narrow rail now cleanly contains the primary folder navigation toggle, new personal task button, theme toggle, and user initials settings link.
  - Global AI functionality remains consolidated in the unified Kyu floating assistant widget (`FAB`).
- **Verification Evidence:**
  - TypeScript: `pnpm tsc --noEmit` -> Exit Code 0 (clean, 0 errors).
  - Runtime CDP Automated Test (`scratch/verify-sidebar-cleanup.cjs`):
    - `tray.buttonCount: 3` (Folder toggle, New task, Mode toggle).
    - `hasAskAIButtonInTray: false`.
  - Visual Screenshot:
    - [`evidence/sidebar-no-ai-button.png`](evidence/sidebar-no-ai-button.png) (Cleaned sidebar rail).

### M-23: Unified Mobile Table Container & Compact Data Hierarchy
- **Status:** `DEMO_READY`
- **Scope Completed:**
  1. **Phase 1: Unified Mobile Table Container:**
     - Updated table wrapper in [`src/components/organisms/work-list.tsx`](src/components/organisms/work-list.tsx) to `bg-surface border border-border md:border-border/70 rounded-xl md:rounded-2xl overflow-hidden shadow-xs md:shadow-2xs`.
     - Completely unified the mobile task feed into one cohesive surface container instead of detached floating cards.
     - Preserved hidden table header on mobile (`hidden md:table-header-group`) and full header on desktop.
  2. **Phase 2: Row-Level Continuous Dividers:**
     - Stripped out `mb-3`, `rounded-xl`, and detached card borders on mobile rows.
     - Removed `space-y-3` from `<tbody>`.
     - Applied continuous list dividers to `<tr>`: `block md:table-row bg-surface border-b border-border/60 last:border-none md:border-b-0 p-4 md:px-0 md:py-0 hover:bg-canvas/70 transition-colors cursor-pointer group`.
  3. **Phase 3: Compact Mobile Data Stacking:**
     - **Top Row (Primary Context):** Checkbox/toggle button + Assignment title with `truncate` on the left, Course code pill pinned to the far right.
     - **Middle Row (Metadata):** Source platform icon and title on the left, Due date on the far right (`flex justify-between items-center text-xs md:text-sm text-textSecondary mt-2 md:mt-0`).
     - **Bottom Row (Status Pills):** Subtle separator `border-t border-border/50 pt-3 mt-3` with "Personal: [To do]" and "Official: [Status]" cleanly aligned side-by-side (`flex items-center gap-2.5 sm:gap-3 flex-wrap`).
- **Verification Evidence:**
  - TypeScript: `pnpm tsc --noEmit` -> Exit Code 0 (clean, 0 errors).
  - Runtime CDP Automated Test (`scratch/verify-unified-mobile-table.cjs` & `scratch/verify-dark-mobile.cjs`):
    - Mobile Viewport (390 x 844):
      - Container: `borderRadius: "16px"` (`rounded-xl`), `borderWidth: "1px"`, `overflow: "hidden"`.
      - Table Layout: `tableDisplay: "block"`, `theadDisplay: "none"`, `tbodyDisplay: "block"`.
      - Rows: `firstRowDisplay: "block"`, `firstRowMarginBottom: "0px"`, `firstRowBorderRadius: "0px"`, `firstRowBorderBottomWidth: "1px"`.
      - Status Pills: `Personal: To do Official: Not submitted` aligned side-by-side.
    - Desktop Viewport (1440 x 900):
      - Standard 5-column table: `tableDisplay: "table"`, `theadDisplay: "table-header-group"`, `tbodyDisplay: "table-row-group"`, `firstRowDisplay: "table-row"`, `firstCellDisplay: "table-cell"`.
  - Visual Screenshots:
    - [`evidence/mobile-work-unified-table.png`](evidence/mobile-work-unified-table.png) (Light Mode: Clean unified mobile table container with continuous dividers)
    - [`evidence/mobile-work-unified-dark.png`](evidence/mobile-work-unified-dark.png) (Dark Mode: Cohesive night table container with refined borders)
    - [`evidence/desktop-work-unified-table.png`](evidence/desktop-work-unified-table.png) (Desktop Mode: Unchanged 5-column full table).

### M-24: Floating Pill Mobile Navigation, Perfect Icon Centering & Canvas Cutout
- **Status:** `DEMO_READY`
- **Scope Completed:**
  1. **Phase 1: Convert to a Floating Pill:**
     - Updated [`src/components/organisms/app-shell/mobile-nav-bar.tsx`](src/components/organisms/app-shell/mobile-nav-bar.tsx) container from full-width bottom-docked to a floating pill: `fixed bottom-6 left-4 right-4 md:hidden z-50 rounded-full bg-surface shadow-[0_8px_32px_rgba(0,0,0,0.08)] border border-border/40`.
     - Elevated mobile Kyu AI floating action button in [`src/components/organisms/ai-drawer.tsx`](src/components/organisms/ai-drawer.tsx) to `bottom-28 right-4` to float cleanly above the pill with zero crowding.
  2. **Phase 2: Perfect Icon Centering:**
     - Elevated active circular bubble container with absolute centering: `flex items-center justify-center w-14 h-14 rounded-full absolute -top-5 left-1/2 -translate-x-1/2 bg-primary shadow-lg shadow-primary/30`.
     - Direct inclusion of the active SVG icon within the bubble container (`h-6 w-6 text-white shrink-0 block m-0 p-0`), guaranteeing mathematical dead-center positioning (`relativeX: 16px, relativeY: 16px` within the 56px circle).
  3. **Phase 3: True Transparent Cutout (Canvas Negation):**
     - Eradicated fake static white borders and placeholder wings.
     - Applied `ring-4 ring-[var(--canvas)]` around the circular active bubble, dynamically matching the underlying page canvas background in both Light Mode (`#F7F9FC`) and Dark Mode (`#0F172A`).
     - Spring physics motion horizontally glides the bubble and the transparent cutout ring in lockstep at 60fps across tab changes.
- **Verification Evidence:**
  - TypeScript: `pnpm tsc --noEmit` -> Exit Code 0 (clean, 0 errors).
  - Runtime CDP Automated Test (`scratch/verify-floating-pill-nav.cjs`):
    - Floating Pill Geometry: `bottom: "24px"`, `left: "16px"`, `right: "16px"`, `borderRadius: "rounded-full"`, `boxShadow: "[0_8px_32px_rgba(0,0,0,0.08)]"`.
    - Active Bubble Geometry: `top: "-20px" (-top-5)`, `width: "56px"`, `height: "56px"`, `borderRadius: "50%"`, `ring: "4px var(--canvas)"`.
    - Icon Centering: `svg.isCenteredX: true`, `svg.isCenteredY: true` (`relativeX: 16px, relativeY: 16px` for 24px icon in 56px bubble).
    - Multi-Tab Interaction: Verified smooth translation between Home, My Work, Courses, and Settings.
  - Visual Screenshots:
    - [`evidence/mobile-floating-nav-home.png`](evidence/mobile-floating-nav-home.png) (Home tab active: Floating pill, elevated centered icon, ring cutout)
    - [`evidence/mobile-floating-nav-work.png`](evidence/mobile-floating-nav-work.png) (My Work tab active: Smooth slide, centered checkmark)
    - [`evidence/mobile-floating-nav-courses.png`](evidence/mobile-floating-nav-courses.png) (Courses tab active: Centered folder icon, no border collisions)
    - [`evidence/mobile-floating-nav-dark.png`](evidence/mobile-floating-nav-dark.png) (Dark Mode: Seamless `var(--canvas)` negation, zero fake white ring).

### M-25: Mobile Vertical Screen Space Optimization & Header Quick Action
- **Status:** `DEMO_READY`
- **Scope Completed:**
  1. **Phase 1: Hide the Bottom Empty State Card (Mobile):**
     - Targeted the "No personal tasks yet" card in [`src/components/organisms/work-list.tsx`](src/components/organisms/work-list.tsx) and applied `hidden md:flex`.
     - Eradicated large vertical dead-space at the bottom of the mobile viewport while preserving full desktop rendering.
  2. **Phase 2: Relocate "+ Add task" to the Top Filter Row:**
     - Restructured the top filter section into a full-width header (`flex justify-between items-center w-full md:w-auto`).
     - Segmented filter controls ("All", "To do", "Done") sit on the left.
     - Injected mobile-only right-aligned "+ Add task" action button styled with Blueberry Sorbet primary accent: `flex md:hidden items-center justify-center bg-[var(--primary)] text-white px-4 py-1.5 rounded-full text-sm font-medium shadow-sm active:scale-95 transition-transform`.
     - Wire-connected directly to `setTaskSheetOpen(true)`, instantly opening the personal task sheet upon tap without requiring scrolling.
- **Verification Evidence:**
  - TypeScript: `pnpm tsc --noEmit` -> Exit Code 0 (clean, 0 errors).
  - Runtime CDP Automated Test (`scratch/verify-work-mobile-actions.cjs`):
    - Mobile Viewport (390 x 844):
      - `addTaskBtn`: `exists: true`, `text: "+ Add task"`, `display: "flex"`, `borderRadius: "rounded-full"`, `backgroundColor: "rgb(63, 85, 181)"` (Primary), `color: "white"`, `isOppositePills: true`.
      - Bottom Card: `display: "none"` (`isHiddenOnMobile: true`).
      - Click Trigger: Verified tap on "+ Add task" opens the Personal Task dialog sheet immediately.
    - Desktop Viewport (1440 x 900):
      - `mobileAddTaskBtnHiddenOnDesktop: true`.
      - `bottomCardVisibleOnDesktop: true` (`display: "flex"`).
  - Visual Screenshots:
    - [`evidence/mobile-work-add-task-header.png`](evidence/mobile-work-add-task-header.png) (Mobile Header: Segmented filter on left, "+ Add task" on right, bottom card hidden)
    - [`evidence/mobile-work-add-task-sheet.png`](evidence/mobile-work-add-task-sheet.png) (Interactive verification: Dialog sheet triggered from top header)
    - [`evidence/desktop-work-clean.png`](evidence/desktop-work-clean.png) (Desktop Mode: Unchanged desktop header and visible bottom task helper).

### M-26: Centralized Course LMS Filter Pills
- **Status:** `DEMO_READY`
- **Scope Completed:**
  - Targeted the LMS filter pill container in [`src/app/(student)/courses/page.tsx`](src/app/(student)/courses/page.tsx).
  - Applied `justify-center` to the parent container (`flex flex-wrap justify-center gap-1.5 md:gap-2 w-full md:w-auto items-center rounded-2xl md:rounded-full bg-segment p-1 border border-border/60 text-xs`).
  - Added `justify-center` to individual filter buttons ("All", "Microsoft Teams", "Google Classroom"), resolving the asymmetrical whitespace on the right and locking in perfect bilateral symmetry.
- **Verification Evidence:**
  - TypeScript: `pnpm tsc --noEmit` -> Exit Code 0 (clean, 0 errors).
  - Runtime CDP Automated Test (`scratch/verify-courses-center.cjs`):
    - Bilateral Symmetry: `leftSpace: 61.72px`, `rightSpace: 61.73px`, `difference: 0.015px`, `isSymmetrical: true`.
    - Desktop Alignment: Clean right-aligned container with standard widths preserved.
  - Visual Screenshots:
    - [`evidence/mobile-courses-centralized-filters.png`](evidence/mobile-courses-centralized-filters.png) (Centralized filter buttons on mobile)
    - [`evidence/desktop-courses-centralized-filters.png`](evidence/desktop-courses-centralized-filters.png) (Desktop alignment verified).

### M-27: Course Workspace Docked Materials & Tab Navigation Simplification
- **Status:** `DEMO_READY`
- **Scope Completed:**
  1. **Phase 1: Tab Navigation Cleanup:**
     - Removed the "Materials" tab and its state handler from the header navigation in [`src/app/(student)/courses/[courseId]/page.tsx`](src/app/(student)/courses/[courseId]/page.tsx).
     - The course header tabs now strictly toggle between "Updates" and "To-dos".
  2. **Phase 2: Right Column Purge:**
     - Purged legacy "SOURCE DETAILS" and "PERSONAL FOLDER COLOR" cards from the right-hand column (`lg:col-span-4`).
     - Removed obsolete color configuration pickers from the course page.
  3. **Phase 3: Docked Materials Content:**
     - Extracted the Course Materials file list and permanently docked it in the right column inside a surface card (`bg-surface rounded-2xl border border-border/70 p-5 shadow-2xs`).
     - Added prominent "Course Materials" header, descriptive subtext, file count badge, and refined file item styling with bespoke icons.
  4. **Phase 4: Mobile Responsiveness & Stacking:**
     - Built on responsive `grid grid-cols-1 lg:grid-cols-12` layout.
     - On mobile screens, the left column (Updates/To-dos) renders first, and the Course Materials card cleanly stacks directly beneath it.
     - Wrapped inner text in `truncate` and `min-w-0 flex-1` ensuring zero layout breaks on small viewports.
- **Verification Evidence:**
  - TypeScript: `pnpm tsc --noEmit` -> Exit Code 0 (clean, 0 errors).
  - Runtime CDP Automated Test (`scratch/verify-course-materials-dock.cjs` & `scratch/verify-course-materials-scroll.cjs`):
    - Desktop Viewport (1440 x 900):
      - `hasMaterialsTab: false` (Tabs: "Updates 2", "To-dos 1").
      - `hasSourceDetails: false`, `hasFolderColor: false`.
      - `materialsCardFound: true`, `materialsHeadingText: "Course Materials"`, `materialFileCount: 3`.
    - Mobile Viewport (390 x 844):
      - Responsive Stacking: `isStackedBelow: true` (`rightColTop: 1196px >= leftColBottom: 1172px`).
      - Horizontal Integrity: `hasOverflow: false` (card width: 460px / within container, zero clipping).
  - Visual Screenshots:
    - [`evidence/desktop-course-docked-materials.png`](evidence/desktop-course-docked-materials.png) (Desktop: Simplified 2-tab navigation + permanently docked Course Materials card on right)
    - [`evidence/mobile-course-docked-materials.png`](evidence/mobile-course-docked-materials.png) (Mobile: Clean top section with simplified tabs)
    - [`evidence/mobile-course-materials-scrolled.png`](evidence/mobile-course-materials-scrolled.png) (Mobile: Docked Materials stacked cleanly below announcements).

### M-28: Courses LMS Filter Single-Line Flex & Conditional Mobile Text
- **Status:** `DEMO_READY`
- **Scope Completed:**
  1. **Phase 1: Single-Line Flex-Nowrap Container:**
     - Target container: Segmented filter in [`src/app/(student)/courses/page.tsx`](src/app/(student)/courses/page.tsx).
     - Applied `flex flex-nowrap items-center justify-between w-full md:w-auto gap-1 md:gap-2 rounded-2xl md:rounded-full bg-segment p-1 border border-border/60 text-xs overflow-hidden`.
     - Scaled buttons proportionally with `flex-1 md:flex-initial flex items-center justify-center gap-1.5 min-w-0`.
  2. **Phase 2: Conditional Mobile Text Labels:**
     - Microsoft Teams: `<span className="block sm:hidden truncate">Teams</span><span className="hidden sm:block">Microsoft Teams</span>`.
     - Google Classroom: `<span className="block sm:hidden truncate">Classroom</span><span className="hidden sm:block">Google Classroom</span>`.
  3. **Phase 3: Micro-Typography & Proportional Padding:**
     - Button sizing: `px-1.5 py-1.5 md:px-4 md:py-2 text-[11px] md:text-sm font-medium`.
     - Badges: `w-4 h-4 md:w-5 md:h-5 text-[10px] md:text-xs font-bold shrink-0`.
- **Verification Evidence:**
  - TypeScript: `pnpm exec tsc --noEmit` -> Exit Code 0 (clean, 0 errors).
  - Runtime CDP Automated Test (`scratch/verify-courses-375px.cjs`):
    - Mobile Viewport: `isSingleLine: true`, `flexWrap: "nowrap"`, `overflowsViewport: false`, `visibleTexts: ["All 5", "Teams 2", "Classroom 3"]`, badge size: `16x16px`, font size: `11px`, padding: `6px`.
    - Desktop Viewport: `isSingleLine: true`, `visibleTexts: ["All 5", "Microsoft Teams 2", "Google Classroom 3"]`.
  - Visual Screenshots:
    - [`evidence/mobile-courses-375px-single-line.png`](evidence/mobile-courses-375px-single-line.png) (Clean single-line mobile filter buttons with shortened labels and zero overflow)
    - [`evidence/desktop-courses-full-labels.png`](evidence/desktop-courses-full-labels.png) (Desktop header maintaining full brand labels and spacious padding).

### M-29: Kyu AI FAB De-noising & Tactile Hover State
- **Status:** `DEMO_READY`
- **Scope Completed:**
  1. **Phase 1: Eradicate the SOS Pulse:**
     - Removed the continuous radiating ring element (`animate-ping` span) from [`src/components/organisms/ai-drawer.tsx`](src/components/organisms/ai-drawer.tsx).
     - The widget now sits statically without visual distraction or false urgency.
  2. **Phase 2: Size Reduction:**
     - Reduced FAB dimensions from `h-12 w-12 sm:h-14 sm:w-14` (56px) down to `h-10 w-10 md:h-12 md:w-12` (40px on mobile, 48px on desktop).
     - Scaled inner icons (`SoftSparkleIcon`, `SoftCloseIcon`) proportionally to `h-4 w-4 md:h-5 md:w-5` (16px on mobile, 20px on desktop) for balanced padding and centering.
  3. **Phase 3: Tactile Hover Physics:**
     - Applied smooth, intent-driven transitions: `transition-all duration-300 ease-out hover:scale-110 hover:-translate-y-1 hover:shadow-xl active:scale-95`.
     - Added subtle icon rotation on hover: `group-hover:rotate-12 group-hover:scale-110 transition-transform duration-300 ease-out`.
- **Verification Evidence:**
  - TypeScript: `pnpm exec tsc --noEmit` -> Exit Code 0 (clean, 0 errors).
  - Runtime CDP Automated Test (`scratch/verify-kyu-fab.cjs`):
    - Desktop Idle: `hasPingElement: false`, `btnWidth: 48px`, `btnHeight: 48px`, `iconWidth: 20px`, `iconHeight: 20px`.
    - Desktop Hover: `hoverBtnWidth: 52.8px` (110% scale verified), elevation verified (`hover:-translate-y-1`).
    - Mobile Viewport: `hasPingElement: false`, `btnWidth: 40px`, `btnHeight: 40px`, `iconWidth: 16px`, `iconHeight: 16px`.
    - Interactive Toggle: Tested FAB click opens chatbox and transitions icon to Close (`hasCloseBtn: true`).
  - Visual Screenshots:
    - [`evidence/desktop-kyu-fab-idle.png`](evidence/desktop-kyu-fab-idle.png) (Desktop: Static, non-pulsing 48px FAB)
    - [`evidence/desktop-kyu-fab-hover.png`](evidence/desktop-kyu-fab-hover.png) (Desktop: Hover state with elevation, scale-110, and rotated sparkle)
    - [`evidence/mobile-kyu-fab-scaled.png`](evidence/mobile-kyu-fab-scaled.png) (Mobile: 40px compact FAB docked cleanly above bottom nav).

### M-30: Course Materials 5-Item Pagination & Layout Constraint
- **Status:** `DEMO_READY`
- **Scope Completed:**
  1. **Phase 1: Pagination State & Data Slicing:**
     - Created modular `CourseMaterialsCard` in [`src/app/(student)/courses/[courseId]/page.tsx`](src/app/(student)/courses/[courseId]/page.tsx).
     - Initialized pagination state: `const [currentPage, setCurrentPage] = useState(1)`.
     - Defined `ITEMS_PER_PAGE = 5` and derived active slice: `paginatedMaterials = materials.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE)`.
  2. **Phase 2: Constrained List Rendering & Stable Height:**
     - Mapped over `paginatedMaterials` to enforce maximum 5 items per view.
     - Added stable minimum height (`min-h-[345px]` when `materials.length > ITEMS_PER_PAGE`) to prevent layout jumping when switching to final pages with fewer items.
  3. **Phase 3: Compact Design-System Pagination Footer:**
     - Conditionally rendered footer ONLY when `materials.length > ITEMS_PER_PAGE`.
     - Displayed dynamic index range (`${startItem}-${endItem} of ${materials.length}`) using `text-xs text-[var(--text-tertiary)]`.
     - Added Previous/Next chevron buttons with disabled boundary states (`currentPage === 1` and `currentPage === totalPages`) and subtle hover effects (`hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full p-1`).
- **Verification Evidence:**
  - TypeScript: `pnpm exec tsc --noEmit` -> Exit Code 0 (clean, 0 errors).
  - Runtime CDP Automated Test (`scratch/verify-materials-pagination.cjs` & `scratch/capture-scrolled-materials.cjs`):
    - NET101 Page 1: `rowCount: 5`, `indicatorText: "1-5 of 7"`, `prevDisabled: true`, `nextDisabled: false`.
    - NET101 Page 2: `rowCount: 2`, `indicatorText: "6-7 of 7"`, `prevDisabled: false`, `nextDisabled: true`, stable height: `345px`.
    - Return to Page 1: `indicatorText: "1-5 of 7"`.
    - IM201 (3 files <= 5): `rowCount: 3`, `hasFooter: false` (Zero unnecessary controls).
    - Mobile Stacking: Responsive layout verified without layout breaks.
  - Visual Screenshots:
    - [`evidence/desktop-course-materials-page1.png`](evidence/desktop-course-materials-page1.png) (Desktop NET101: 5 items, "1-5 of 7", active Next button)
    - [`evidence/desktop-course-materials-page2.png`](evidence/desktop-course-materials-page2.png) (Desktop NET101: 2 items, "6-7 of 7", active Previous button, stable height)
    - [`evidence/desktop-course-materials-im201.png`](evidence/desktop-course-materials-im201.png) (Desktop IM201: 3 items without pagination footer)
    - [`evidence/mobile-course-materials-paginated.png`](evidence/mobile-course-materials-paginated.png) (Mobile NET101: Stacked card with pagination footer).

### M-31: Unified UniversalPagination Component & Platform Rollout
- **Status:** `DEMO_READY`
- **Scope Completed:**
  1. **Phase 1: Component Architecture & Props:**
     - Created global [`src/components/ui/UniversalPagination.tsx`](src/components/ui/UniversalPagination.tsx) with re-exports in [`src/components/ui/index.ts`](src/components/ui/index.ts) and [`components/ui/UniversalPagination.tsx`](components/ui/UniversalPagination.tsx).
     - Defined strict TypeScript interface `UniversalPaginationProps`:
       - `currentPage: number`
       - `totalPages: number`
       - `onPageChange: (page: number) => void`
       - `variant?: "standard" | "compact"` (default: `"standard"`)
       - `totalItems?: number` (optional item count)
       - `itemsPerPage?: number` (optional page size for precise index range calculation)
       - `className?: string`
  2. **Phase 2: Minimalist Visual Language (Tailwind CSS):**
     - Container: Standard uses `<nav className="flex items-center justify-between w-full mt-6 pt-4 border-t border-slate-100 dark:border-white/5">`; Compact uses `<nav className="flex items-center justify-between w-full mt-2 pt-1 border-t-0">` with zero top border for constrained cards.
     - Controls: Weightless circular chevron buttons (`w-8 h-8 rounded-full text-[var(--text-secondary)] hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none`).
     - Page Numbers: Minimalist rounded pills (`w-8 h-8 rounded-full text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800`), active page styled with solid primary brand fill (`bg-[var(--primary)] text-white shadow-sm font-semibold`).
  3. **Phase 3: Responsive Truncation Logic & Mobile Condensation:**
     - Dynamic 7-slot truncation when `totalPages > 5` with ellipsis (`...`):
       - Near start (`currentPage <= 3`): `[1, 2, 3, 4, '...', totalPages]`
       - In middle: `[1, '...', currentPage - 1, currentPage, currentPage + 1, '...', totalPages]`
       - Near end (`currentPage >= totalPages - 2`): `[1, '...', totalPages - 3, totalPages - 2, totalPages - 1, totalPages]`
     - Mobile Viewport Condensation (`sm:hidden`): Page number buttons are hidden on small screens (`hidden sm:flex`), replaced by a clean center indicator (`Page X of Y` or `${startItem}-${endItem} of ${totalItems}`).
  4. **Phase 4: System-Wide Rollout:**
     - **My Work Table** ([`src/components/organisms/work-list.tsx`](src/components/organisms/work-list.tsx)): Integrated `UniversalPagination` (`variant="standard"`), configured `itemsPerPage = 4` to enable responsive multi-page navigation across demo assignments.
     - **Course Folders** ([`src/app/(student)/settings/page.tsx`](src/app/(student)/settings/page.tsx)): Integrated `UniversalPagination` (`variant="standard"`), bound 0-indexed `coursePageIndex` to 1-indexed pagination controls with `COURSES_PER_PAGE = 3`.
     - **Course Materials Docked Card** ([`src/app/(student)/courses/[courseId]/page.tsx`](src/app/(student)/courses/[courseId]/page.tsx)): Integrated `UniversalPagination` (`variant="compact"`), seamlessly rendering `${startItem}-${endItem} of ${materials.length}` and chevron controls with zero container border inflation.
- **Verification Evidence:**
  - TypeScript: `pnpm exec tsc --noEmit` -> Exit Code 0 (clean, 0 errors).
  - Truncation Algorithm Mathematical Unit Test (`scratch/test-truncation.cjs`): Verified near start, middle, and end permutations up to 8 pages.
  - Runtime CDP Automated Test (`scratch/verify-universal-pagination.cjs`):
    - My Work Desktop: `navTag: "NAV"`, `hasBorder: true`, `prevDisabled: true`, `nextDisabled: false`, buttons `["1", "2"]`, active page `1` with primary background.
    - My Work Mobile: `pageButtonsContainerHiddenOnMobile: true`, mobile indicator `1-4 of 5`.
    - Settings Course Folders: `pageCount: 2`, buttons `["1", "2"]`, active `1`.
    - Course Materials: `variant="compact"`, `hasBorderTop: false` (`border-t-0`), indicator `1-5 of 7`, Previous/Next chevron buttons.
  - Visual Screenshots:
    - [`evidence/desktop-universal-pagination-work.png`](evidence/desktop-universal-pagination-work.png) (Desktop My Work: Weightless footer, active page pill, chevron buttons)
    - [`evidence/mobile-universal-pagination-work.png`](evidence/mobile-universal-pagination-work.png) (Mobile My Work: Single-line condensed indicator "1-4 of 5" between chevrons)
    - [`evidence/desktop-universal-pagination-settings.png`](evidence/desktop-universal-pagination-settings.png) (Desktop Settings: Course folders centered pagination with active page pill)
    - [`evidence/desktop-universal-pagination-materials.png`](evidence/desktop-universal-pagination-materials.png) (Desktop Course Materials: Compact borderless docked card pagination).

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
