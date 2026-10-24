# QCU Academic Hub — Brand Direction Lite + UI Design System Lite v0.1

**Document status:** PROPOSED DESIGN WORKING SPECIFICATION — ready for the next S03 refinement; **not** the final production design-system freeze  
**Prepared:** October 24, 2026  
**Project:** QCU Academic Hub / `jieuneun1999/Initial-Centralized-LMS`  
**Design concept:** **Quiet Academic — Linear-first**  
**Approval boundary:** The Linear-first art direction is already approved in Visual Reference Baseline v1.0; the specific tokens, sizes, mark treatment, and component recipes proposed here remain candidates until desktop **and** mobile S03 are reviewed together.

> **North star:** A calm, exacting academic workspace that lets students understand what matters next, when it's due, and where it came from. **Linear-level interface discipline, translated into an original student-focused product; not a Linear clone.**

---

## 0. Source-of-truth hierarchy (do not silently override)

1. [**Frozen Screen Structure & UX Flow Contract v1.0**](../product/QCU_Academic_Hub_Frozen_Screen_Structure_v1.0.md) controls screens S01–S10, U01–U02, routes, actions, state propagation and product boundaries.
2. [**Frozen Implementation Plan v1.0**](../product/QCU_Academic_Hub_Implementation_Plan_v1.0.md) controls architecture, milestone scope, connectors, AI/privacy and release claims.
3. [**Frozen Visual Reference Baseline v1.0**](./QCU_Academic_Hub_Frozen_Visual_Reference_Baseline_v1.0.md) controls the **approved** dominant visual character: Linear-first, Quiet Academic, task-first, subtle Campus Blue, minimalist and honest about source states.
4. [**Visual Direction Handoff v1.0**](./VISUAL_DIRECTION_HANDOFF_v1.0.md) controls planned screen-reference order, prompt contracts and consistency checks.
5. **This document** is a **refinement and proposed component/token interpretation** of (3), **not a new UX contract** and not permission to change established navigation.

**Status key:** `LOCKED` = required by an earlier frozen contract or explicitly approved reference direction; `PROVISIONAL` = strong design candidate to test in the next images; `DEFERRED` = no final decision yet. An image is evidence for critique, not proof a design system has been approved.

## 1. Why the current S03 references still feel unfinished

Observed in the latest desktop generation (the image generated after the first refinement), and in the prior desktop/mobile pair:

| Current issue | Why it weakens product quality | Design correction |
|---|---|---|
| Greeting breaks into a dramatic two-line hero (`Good afternoon,` / `Alex.`) | Visual drama competes with the student task | Keep a modest one-line greeting or an understated two-line hierarchy with the **student work** as focal content |
| **Next Up** and **This Week** show the same three assignments as nearly identical full rows | Reads like filler and doubles information density without improving understanding | Preserve both sections, but render **This Week as an abbreviated temporal overview**, e.g., compact days/date strip with counts and a few labels—not another duplicate checklist |
| Thick/boxed sectional whitespace and regular one-size rows | Appears as a wireframe elevated by borders rather than a designed workspace | Use one dominant content column with consistent section rhythm, calm hairline separators and a clear hierarchy of first, second, third priority |
| Official LMS logos are bright and disparate | Brand icons dominate student work and break a restrained component vocabulary | Use small neutral text labels (`Teams`, `Classroom`, `Canvas`) or restrained source glyphs; demo state should remain explicit; do not imply integration is live |
| Too many identical blue links, chevrons, colored dots and pills | Multiple competing signals, no clear focal CTA | Reserve accent for selection, important controls, focused/active states, unread, and primary action; cap row-level affordances to what's functionally useful |
| Wordmark, large sidebar labels and card styling feel like separate visual families | No coherent brand system | Define a single typographic family, two logo sizes, a neutral sidebar pattern and shared elevation/radius rules |
| Date inconsistency in successive generations (Oct 2024/2025 despite Oct 2026 design session) | Makes reference artifacts internally unreliable | Set one **fictional canonical October 2026 dataset** and audit all date labels against it; never label sample LMS data as actually synced |

**Conclusion:** Keep the approved information architecture. Change **hierarchy, composition, token consistency, and component execution**. Do not chase uniqueness by adding fake features or decorative branding.

## 2. Brand foundation — QUIET ACADEMIC (`LOCKED` concept)

### 2.1 Brand promise and role

**Working positioning:** *An organized academic home for what matters next.* QCU Academic Hub aggregates **accessible** academic items, source links and personal planning into a student-first workspace; it is **not** a replacement LMS or an official university portal.

**Core jobs:**

- **See:** Identify approaching academic work without searching multiple places.
- **Understand:** See each item's subject, deadline, personal status and provenance.
- **Act:** Open a detail, organize personal progress, or follow a valid original source.

**Three brand traits:** `Quiet competence` + `Academic clarity` + `Human warmth`.

**Desired impression:** Crafted, capable, approachable, restrained, trustworthy. Product personality comes from **precision and calm**, not novelty graphics.

### 2.2 Brand vocabulary and voice (`PROVISIONAL` copy style)

- **Use:** Clear, concise, factual and student-centered language. “Next up”, “My Work”, “Open source”, “Last synced”, “Personal task”, “Needs reconnecting”.
- **Avoid:** Aggressive growth language, corporate KPI language, gamified streaks, “boost your productivity by 200%”, exaggerated AI claims and overfriendly exclamations.
- **Urgency:** State exact facts, not emotional pressure: “Due tomorrow” rather than “Hurry! You're falling behind!”.
- **Transparency:** Say “Demo source” for mock imports, “Personal task” for manual records, and “Last synced [timestamp]” only when known.
- **AI tone:** Concise, source-linked, no invented coursework, no claim that an assignment was officially submitted.
- **Copy hierarchy:** Task/title first → course + source metadata → due/recency and personal status → optional details.

### 2.3 Identity expression (`PROVISIONAL`)

- **Display name:** `QCU Academic Hub`; `QCU Hub` permitted only on very narrow surfaces per frozen UX contract.
- **Wordmark:** Prefer a single cohesive **sans-serif** typographic system. `QCU` should feel like part of the same product name, not a separate faux-university crest or oversized serif logo. Candidate: medium-weight `QCU` + quieter `Academic Hub` adjacent or beneath; one consistent alignment.
- **App symbol:** Optional simple original geometric monogram/mark that scales to ~20–24 px; avoid graduation caps, quills, brain/sparkle mascots, university seals and Linear's own proprietary assets.
- **Institutional neutrality:** Do **not** imply official QCU endorsement. The name describes the proposed audience; real deployment rights/brand approval are separate decisions.
- **No obligatory tagline** in the app shell; a quiet product is more credible without a repeated marketing message.

## 3. Visual grammar — how the Linear influence actually manifests

### `LOCKED` principles

1. **One dominant reading path:** Home's Next Up wins. All other sections quietly support decision-making.
2. **Navigation recedes:** Muted sidebar, compact selected state, main workspace holds attention.
3. **Typography does the heavy lifting:** Weight/spacing/contrast establish hierarchy before boxes or accent colors.
4. **Structured, not sterile:** Dense enough to feel useful; enough negative space to scan; no huge blank zones used as a substitute for design.
5. **Single family of components:** Reuse the same list-row alignment, metadata, source, due date, button, focus and status patterns across every screen.
6. **Minimal brand color, maximal semantic truth:** Campus Blue communicates interaction and selected/unread state; it does not tint every icon, provider or panel.
7. **Original translation:** Borrow Linear's visual discipline, **not its exact screens, logo, icon set, wording, proprietary assets or design files**.

**Useful mental model:** One refined productivity *document* with excellent navigation—not a dashboard assembled from unrelated modules.

## 4. Working token proposal (`PROVISIONAL`, not a final design-system freeze)

Exact values below provide a **single coherent target for the next visual generation**. We may adjust values **together** after comparing desktop and mobile; do not freeze these as production CSS variables prematurely.

### 4.1 Color roles and candidate palette

| Semantic role | Working value | Usage |
|---|---|---|
| `canvas` | `#F8F9FB` | Main application background; almost white, neutral-cool |
| `surface` | `#FFFFFF` | Main readable surface, sheets, menus |
| `sidebar` | `#F6F7F9` | Slightly separated neutral rail, **not** navy |
| `ink` | `#18212F` | Primary headings and academic task titles |
| `muted` | `#647084` | Course/source metadata, supporting copy |
| `faint` | `#8893A4` | Low-emphasis timestamps and auxiliary text only |
| `hairline` | `#E7EAF0` | Row separators, quiet section boundaries |
| `campus-blue` | `#275DAD` | Selected nav, actual primary action, focus/links |
| `blue-subtle` | `#EDF3FC` | Restrained selected nav background, optional badge |
| `warning-text` | `#8A5600` | Warning/needs attention labels paired with text |
| `danger-text` | `#B42318` | Failures and destructive action confirmation |
| `success-text` | `#24704D` | Verified success, with text labels |

**Rules:**

- Blue is not a default tint for task icons, table dots, section headings or provider marks.
- Avoid three different blues on the same row; one primary accent family is enough.
- Use neutral chips for `To do`, quietly blue for `In progress`, neutral/affirming for `Done`. Actual contrast must be checked before production approval.
- Status **words** remain visible; never rely on color alone. Color is supportive, not identity.
- Do not make an official LMS provider logo a major colored visual element; a small neutral source name suffices.
- Aim for WCAG AA text contrast (4.5:1 for normal text; 3:1 for large text/UI boundaries where applicable), validated in code rather than assumed from a screenshot.

### 4.2 Typography recipe

**Typeface:** Choose **one** high-quality sans for product UI, preferably **Geist** or **Inter**; don't mix serif headings and modern sans nav. Final face is `PROVISIONAL` until visual approval and font licensing/availability checks.

| Hierarchy | Desktop target | Mobile target | Weight / design purpose |
|---|---|---|---|
| Page greeting/title | 23–26 px / ~1.25 line-height | 22–24 px | 600; simple, no oversized hero; keep name on one line where practical |
| Section heading | 17–19 px | 18 px | 600; strong but below page greeting |
| Academic item title | 14–15 px | 15–16 px | 550–600; readable and stable across views |
| Body / description | 13–14 px | 14–15 px | 400–450; conversational and calm |
| Metadata/source | 12–13 px | 13–14 px | 400–450; deliberately quiet but legible |
| Action labels | 13–14 px | 14 px | 500; links look interactive, not decorative |
| Utility/context | 12–13 px | 13 px | 400–500; low emphasis only |

**Typographic rules:**

- Avoid faux-seriffed `QCU`, bold title/large subtitle collisions and three competing headers in the same band.
- Prefer one sentence case system: `Next up`, `This week`, `Latest updates` *or* existing approved capitalization consistently (avoid mixed UI title systems). **Do not rename frozen navigation labels.**
- Use 1.4–1.55 line height for supporting text, consistent truncation, true ellipsis only when an accessible full title can be opened.
- In a normal desktop width, academic titles should read as one line when possible; protect date and source clarity.
- Do not shrink below ~12 px merely to fit an image-generation composition; better to reduce nonessential secondary copy.

### 4.3 Spacing, density and geometry

**Spacing primitives:** `4 / 8 / 12 / 16 / 24 / 32 / 40` px. Choose consistent multiples; gaps should explain semantic grouping.

| Component | Working target |
|---|---|
| Desktop sidebar width | ~208–224 px; no vast empty logo panel |
| Desktop top utility/header | ~52–60 px high |
| Main content readable width | ~960–1080 px, left aligned inside the workspace with adequate margins; do not stretch to the extreme right of widescreen |
| Desktop content horizontal inset | ~32–40 px; shrink sensibly on smaller laptops |
| Mobile horizontal inset | 20–24 px on a 390 px reference; avoid pinched columns |
| Home welcome block to Next Up | ~24–32 px, not an oversized hero canyon |
| Between major sections | ~28–40 px, not unrelated empty bands |
| Desktop task row | Typically ~64–76 px depending on metadata lines |
| Mobile task row | Typically ~76–92 px with adequate touch targets |
| Button/icon interactive hit region | Aim at least ~44 × 44 px on touch screens |
| Border radius | ~6–10 px for common controls; no pill-card inflation |
| Elevation | Near-flat default; hairline borders; shallow overlay shadow only where layering is necessary |

**Density logic:** Home = `comfortable`; Work = `compact scannable`; detail = `reading`. Don't enforce a single row height if one item needs an extra line of metadata.

**Viewport references:** desktop ~1440×900, mobile ~390×844. These are **composition targets**, not pixel-locked breakpoints; responsive code determines real behavior.

## 5. Component styling language (`PROVISIONAL` recipes)

### 5.1 Shared desktop shell and sidebar

- Sidebar: faintly tinted neutral; brand at top using one clean wordmark; exactly four nav entries: `Home`, `My Work`, `Courses`, `Updates`.
- Selected state: thin Campus Blue indicator **or** subtle blue-tinted row with visible text; not both an oversized bright rail and a large saturated pill. One purposeful visual signal is sufficient.
- Icons: one restrained **outline** family at ~16–18 px on desktop / ~20 px mobile where needed; similar stroke weight and baseline.
- Utilities: Search and contextual `Ask AI` belong in a quiet top/header area; Settings/account remain secondary. Bell/notification badge should reflect real unread state in implementation, not decorative fake counts.
- Mobile: four fixed bottom nav destinations, consistent names and glyphs; AI/search accessible as global contextual actions. Do not add a fifth AI tab.
- Product brand does not consume more vertical space than task content.

### 5.2 Academic item row — reusable canonical component

**Row priority:** `item title → course → due date → personal status → source/freshness`, arranged responsively without changing data meaning.

- Desktop: one leading **quiet** progress affordance for a deadline-bearing item; title/course stack; source metadata (monochrome text) next; due date next; small status label; optional rightward disclosure indicator **only if needed**.
- Mobile: title + course on the main text column; due date and status stack where room requires; source metadata as a short secondary line; avoid cramming 4 columns into 390 px.
- A small progress circle is a **personal progress action** or meaningful state; it must not be a decorative icon whose click implies official submission. Use explicit state semantics and feedback.
- Entire row opens **S05 Item Detail**. If progress is independently interactive, it needs a separate target and accessible label; `Open source` is another separate target.
- No icon in a tinted 48px square for every row unless a unique item type genuinely requires it. Default to typography plus one small indicator.
- Avoid always-visible simultaneous checkbox + pill + chevron + vibrant provider mark when simpler one-line metadata will suffice.

### 5.3 Source labels and connection provenance

- Example: `NET101 · Microsoft Teams · Demo source`; not an official Teams logo large enough to compete with the title.
- A source can be `Personal task`, `Imported file`, an actually authorized platform, or `Demo source` when synthetic.
- `Last synced` appears only for real sync records; avoid generic `Live` badges or implied authorization.
- On source failure, show `Needs reconnecting` / `Last synced` with clear context; don't make stale work look fresh.
- Source status is **metadata**, not a big colored badge per list item. Use badges only when status cannot be conveyed legibly inline.

### 5.4 Status pills, priority and dates

- Choose low-chroma, compact status surfaces; 12–13 px text; avoid oversized jelly-bean pills.
- `To do` = neutral; `In progress` = subdued blue; `Done` = distinct text/indicator; all map to **personal progress**.
- **Never label personally Done as officially Submitted.** Official source submission state (when reliably available) remains a separate named field in S05.
- Due dates should be right aligned on desktop, easy to compare, with no leading bulky calendar icon unless it adds useful disambiguation.
- Present due-soon/overdue as date + subtle emphasis and words when applicable; don't manufacture urgency based only on color.

### 5.5 Home section patterns

- **Next Up:** a dominant flat list on the canvas, with two to four upcoming academic items. Display useful metadata once.
- **This Week:** a **compact secondary calendar/time overview**, not a second equally sized full task list. E.g., a restrained day/date strip with three markers and a brief explanation of deadline distribution. `Open calendar` → **S04 Calendar mode**. Reuse the **same items**, but do not repeat all names/status pills/metadata. No charts, workload scores, or invented content.
- **Latest Updates:** understated news/inbox rows with concise title, course, time and unread marker; no duplicate course headline and three lines of marketing copy.
- Section headings share one alignment and size; each small action is on the **same baseline**, not a different ornamental pattern.
- Avoid chevrons next to both the section title **and** every row if the section already has a `View all` action.

### 5.6 Search, assistant and overlays

- Search input/launcher: visually subdued utility, placeholder concise, keyboard shortcut only when implemented.
- AI `Ask AI` control: text + small consistent glyph, not a huge gradient button; **S09** opens only when invoked (drawer desktop / full-screen mobile).
- Detail: one legible informational surface with distinct `Open source` and personal progress actions; do not invent official LMS write controls.
- Overlays/dialogs: border + modest radius; focus management and dismiss/back restore previous screen context per frozen UX.

## 6. S03 Home composition — proposed next visual correction

### 6.1 Desktop sketch, content zones

```text
┌───────────────┬────────────────────────────────────────────────────────────────┐
│ QCU Academic  │ Search (quiet)                                   Ask AI  Account│
│ Hub           ├────────────────────────────────────────────────────────────────┤
│ Home          │ Demo workspace (quiet label)                    Current date     │
│ My Work       │ Good afternoon, Alex.                                            │
│ Courses       │ Here's what needs your attention.                               │
│ Updates       │                                                                │
│               │ NEXT UP                                       View all work     │
│               │ Title + course       Source          Due date    Personal status │
│               │ ────────────────────────────────────────────────────────────── │
│               │ (2–4 polished rows, no icon tile per task)                      │
│               │                                                                │
│               │ THIS WEEK                                    Open calendar      │
│               │ [24] ─ [25] ─ [26 •] ─ [27] ─ [28 •] ─ [29] ─ [30 •]           │
│               │ Deadline distribution (small, subordinate, not duplicate rows)  │
│               │                                                                │
│ Profile       │ LATEST UPDATES                                View updates      │
│ Settings      │ Small, refined announcement/feed rows                           │
└───────────────┴────────────────────────────────────────────────────────────────┘
```

This is a **wireframe of visual hierarchy**, not a literal image/pixel constraint. Calendar preview must respect S03 and S04 contracts; the weekly date strip is a **visual representation of existing records**, not a new feature.

### 6.2 Mobile translation

- Compact original QCU Hub identity at top, Search and AI utility actions.
- Small `Demo workspace` indicator (clearly visible, not a hero chip).
- One restrained greeting block; `Next Up` visible quickly with useful row detail.
- `This Week` becomes a short horizontal week/date glance, not another 3-row list.
- `Latest Updates` as a simple feed; bottom nav with **exactly four destinations** and adequate safe area.
- Let content scroll. Do not force every section to fit a single screenshot by making text illegibly small.

### 6.3 Canonical fictional data, dated to the current reference period

**This is invented sample content for visual reference only, not live retrieved academic information.** Each image must include a truthful `Demo workspace` cue and platform data tagged `Demo source`.

| Item identity | Course | Source | Due date | Personal progress |
|---|---|---|---|---|
| `demo-net101-routing` — Static Routing Activity | NET101 | Microsoft Teams · Demo source | Oct 26, **2026** | To do |
| `demo-im-sql` — SQL Database Exercise | Information Management | Google Classroom · Demo source | Oct 28, **2026** | In progress |
| `demo-dsa-stacks` — Stacks and Queues Assessment | DSA | Canvas · Demo source | Oct 30, **2026** | To do |

**Announcements:** `NET101 — New routing instructions posted — Oct 24, 2026`; `Information Management — SQL practice files available — Oct 23, 2026` (both demo). **Context date:** Saturday, Oct 24, 2026. Do **not** mix October 2024, 2025 or 2026 on the same design. Timezone: Asia/Manila when timestamps are shown.

**Shared state:** S03, S04, S05, S07, S08, U01 and AI citations all use this same fictional record identity. Week preview shows its due **distribution**, not duplicates of the entire Next Up list.

## 7. Cross-screen carryover plan

| Component or rule | Home S03 | My Work S04 | Item S05 | Courses S06/S07 | Updates S08 | AI S09 |
|---|---|---|---|---|---|---|
| Quiet desktop shell / mobile bottom nav | ✓ | ✓ | origin context | ✓ | ✓ | contextual surface |
| Academic title/course/source typography | ✓ | ✓ | ✓ | ✓ | relevant items | source citations |
| Date/time presentation | ✓ | ✓ | ✓ | ✓ | event timestamps | retrieved data only |
| Personal status and completion semantics | ✓ | ✓ | ✓ | ✓ | where applicable | read-only explanation |
| Demo/live/stale provenance truth | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Row → canonical detail and Back restoration | ✓ | ✓ | — | ✓ | ✓ | linked detail |

**No visual reference may silently change:** four navigation labels, source CTA behavior, modal return context, personal vs official completion, authorization state, API promises, or AI role.

## 8. Quality review — acceptance criteria for the next S03 pair

**Blocking failures (reject image regardless of aesthetic score):**

- Claims successful live integrations, actual QCU school approval, or official LMS submission without proof.
- Adds/removes primary destinations or introduces a persistent Home AI panel.
- Changes core task identities, dates or personal states across desktop/mobile.
- Duplicates the full Next Up list as an equally prominent This Week list.
- Makes mobile controls unusable, truncates critical task titles/dates without a way to inspect, or uses tiny unreadable text.
- Replicates Linear proprietary branding or exact UI screens.

**Rate each 1–5; target ≥4 in each category before approving:**

1. Linear-first craft and original product identity.
2. Task-first information hierarchy, **low repetition**.
3. Typography, baseline alignment, restrained density and spacing.
4. Clean neutral color, meaningful state contrast and single icon family.
5. Desktop/mobile component continuity and consistent source/data semantics.
6. Credible interactive elements, accessibility and implementation realism.

**Specific side-by-side QA:** Sidebar vs mobile nav names and selection; task row metadata; source labels; date year; personal statuses; exact action destinations; header/AI/search utility consistency; Latest Updates read/unread semantics.

## 9. Implementation-facing guidance (not new milestones)

- Later translate accepted tokens into **named semantic variables**, not scattered Tailwind hex literals.
- Build reusable components (`AppShell`, `PrimaryNav`, `AcademicItemRow`, `SourceMetadata`, `PersonalStatus`, `WeekPreview`, `UpdateRow`, `GlobalUtilities`) with variants rather than hand-tuned per-screen copies.
- Use semantic HTML, accessible buttons, keyboard focus, real empty/loading states and responsive constraints; test touch targets and contrast in a browser.
- Existing frozen implementation milestones stay in force; this document does not change package selection, API plans, OpenRouter/DeepSeek routing or release date.

## 10. Decision register and next step

| Decision | Status | Reason |
|---|---|---|
| Quiet Academic with **Linear dominant** | **LOCKED** | Already approved in frozen Visual Baseline v1.0 |
| Small warmth from Things 3 and Superlist | **LOCKED as subordinate cue** | Supports academic readability without overriding Linear |
| No MyStudyLife aesthetic | **LOCKED** | Explicit earlier decision |
| Neutral light canvas, subdued Campus Blue, flat row-first design | **LOCKED behavior** | Earlier visual baseline |
| UI font: Geist or Inter (one family) | **PROVISIONAL** | Select after refined images |
| Candidate color hex/spacing/dimensions in §4 | **PROVISIONAL** | Visual QA and contrast verification pending |
| Original wordmark/monogram execution | **PROVISIONAL** | No approved brand asset yet |
| This Week compact week/date distribution (same records) | **PROVISIONAL presentation treatment** | Avoid repetition while retaining frozen screen purpose; revise if unreadable |
| Exact mobile/desktop layout, spacing, breakpoint, final pixels | **DEFERRED** | Approve after paired S03 images |
| Full design-system token freeze | **DEFERRED** | Only after visual acceptance of desktop + mobile |

### Recommended production sequence

1. Use **this spec + Frozen Visual Baseline v1.0 + Frozen S03 UX contract** to regenerate **one desktop S03** image, prioritizing typography, hierarchy and nonduplicative week preview.
2. Regenerate **mobile S03 from the approved desktop and the same spec**; ensure identical data semantics and component grammar, but natural mobile layout.
3. Review as a **paired, not isolated**, reference set against §8. Revise until both pass.
4. Only then approve `QCU_Academic_Hub_Design_System_v1.0.md` with final design tokens and approved image links.
5. Proceed to S04 My Work → S05 Item Detail → U02 editor, followed by the remaining frozen screens.

### Short reusable creative brief for the next generator

> Design an original, production-plausible S03 Home for QCU Academic Hub: **Linear-first Quiet Academic**, light neutral canvas, exacting sans-serif typography, compact low-chroma navigation and a single intentional academic-item row system. Make **Next Up** the focal point. Keep **This Week** as a small weekly deadline-distribution view rather than a repeated task list, and **Latest Updates** as a quiet two-item feed. Use restrained Campus Blue only for meaningful actions and states, neutral source labels rather than colorful LMS logos, and precisely consistent fictional October **2026** records. Respect every frozen screen action. Absolutely no KPI cards, heavy shadows, extra tabs, permanent AI panel, colorful icon tiles, fake live integrations, or borrowed Linear branding. Produce one clear, flat desktop app screenshot; the responsive mobile counterpart comes in the paired review.

---

**Document outcome:** We have a more precise visual *working language* for refining the screens while honoring the already-approved Linear-first baseline. **This document is v0.1, not the final design system and not a fourth frozen product contract.**