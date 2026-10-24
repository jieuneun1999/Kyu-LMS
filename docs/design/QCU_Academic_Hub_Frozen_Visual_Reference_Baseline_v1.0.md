# QCU Academic Hub — Frozen Visual Reference Baseline v1.0

**Status:** APPROVED / FROZEN VISUAL DIRECTION  
**Approved:** October 24, 2026  
**Scope:** Art direction and visual reference hierarchy only; **not a finished design system, screen redesign, or new implementation milestone**  
**Project:** QCU Academic Hub / `jieuneun1999/Initial-Centralized-LMS`  
**Next artifact:** S03 Home mobile and desktop image-generation prompt(s), followed by review of actual outputs

> **Design north star:** **Quiet Academic, with Linear as the primary visual foundation.** A refined, minimalist, task-first student workspace that feels intentionally designed, uncluttered, trustworthy, and useful every day—not a corporate admin dashboard, an LMS clone, or a generic AI-generated SaaS template.

---

## 1. Authority and document relationships

This document **freezes the approved visual direction**, rather than altering the approved product or implementation.

| Contract | Controls | Priority in a conflict |
|---|---|---|
| [`Frozen Screen Structure & UX Flow Contract v1.0`](../product/QCU_Academic_Hub_Frozen_Screen_Structure_v1.0.md) | S01–S10, U01–U02; navigation; each action's destination; item and state propagation | **Highest for UX behavior** |
| [`Frozen Implementation Plan v1.0`](../product/QCU_Academic_Hub_Implementation_Plan_v1.0.md) | Next.js/Supabase stack, connectors, DeepSeek/OpenRouter privacy gate, milestone boundaries | **Highest for engineering** |
| **This frozen visual baseline** | Visual personality, hierarchy, references, composition constraints, anti-patterns | **Highest for art direction** |
| [`Visual Direction Handoff v1.0`](./VISUAL_DIRECTION_HANDOFF_v1.0.md) | Screen-by-screen visual-reference order, composition states, prompts and shared patterns | Operational checklist; must follow all frozen contracts |

**Conflict rule:** A generated image is never permission to change route structure, navigation destination, academic semantics, integration truth, or release scope. Correct the image when it conflicts with a frozen document. Changes to a frozen contract require explicit team approval with impact review.

## 2. Approved reference hierarchy

### 2.1 Primary foundation — Linear (approved, dominant)

Use the **visual discipline** associated with Linear's refined productivity application UI:

- Content-first hierarchy with low visual noise; navigation recedes behind the work.
- Compact, clean, understated sidebar and purposeful top-level controls.
- Meticulous typography, alignment, white space, and consistent density.
- Quiet row separators, subtle selected/hover/focus states, restrained pills and badges.
- Sparse, purposeful iconography with a consistent stroke weight.
- Clean detail surfaces, modals, sheets and contextual menus.
- One coherent system across all screens, not unrelated dashboard compositions.

**Interpretation:** An original QCU interface *inspired by* Linear's design principles, **not a literal clone**. Do not copy Linear's logo, proprietary artwork, exact UI screenshots, brand identity, navigation labels or distinctive assets. Adapt the grammar for real student academic tasks.

### 2.2 Supporting cues — subordinate to Linear

| Reference | Limited inspiration to use | Not permitted to override |
|---|---|---|
| Things 3 | Calm, obvious task states; readable task rows; clear "what's next" focus | Canonical task/status semantics and navigation |
| Superlist | Slight warmth and approachability; elegant reading rhythm | Linear-first restrained layout; no excessive styling |
| Todoist | Efficient scanning and filtering for S04 My Work | Do not copy its visual identity or create a separate task manager UX |
| Notion Calendar | Week/calendar information density where needed | Calendar stays a mode of **S04 My Work**, not a new primary tab |
| Raycast AI | Focused, on-demand assistant surface | S09 opens contextually; never make AI a permanent Home column |

**Explicitly excluded from baseline:** MyStudyLife's visual approach. It is **not** an art-direction reference, brand target, dashboard motif or required component source. Academic-domain patterns may be evaluated separately later, only through explicit review.

**Reference weighting:** If cues disagree, favor **Linear's coherent visual foundation**, then QCU-specific usability, then the secondary references. Never construct a patchwork collage.

## 3. Product character and visual goals (frozen)

**Five non-negotiable characteristics:**

1. **Minimal:** One clear visual emphasis per screen; remove everything that does not help a student act.
2. **Calm:** Predominantly neutral surfaces with a small, restrained Campus Blue accent.
3. **Task-first:** Near-term requirements dominate Home, not statistics, charts or illustrations.
4. **Contemporary:** Premium productivity-software craftsmanship rather than an old university portal or a flashy student app.
5. **Transparent:** Source, connection and data freshness must be visible wherever they affect a decision.

**Brand position:** QCU-focused and student-friendly, but **not childish, mascot-led, academic clipart-heavy, or bureaucratic**. Deliver serious functional quality with a touch of warmth. Avoid generically decorating the dashboard with graduation caps, campus skylines, stock photos, book illustrations or giant university emblems.

**Core user question:** "What needs my attention, when is it due, and where are the original instructions?"

## 4. Canonical navigation and screen structure (frozen by UX)

**Four primary destinations:**

- **S03 Home** — focused next-up tasks, this-week preview, most recent updates.
- **S04 My Work** — unified tasks, filters, personal progress, list/calendar modes.
- **S06 Courses** — course directory; leads to S07 Course Workspace.
- **S08 Updates** — academic announcements and meaningful changes, with read/unread states.

**Supporting and global:** S01 Sign In; S02 Connect Sources; S05 Academic Item Detail; S07 Course Workspace; S09 AI Academic Assistant; S10 Settings & Connections; U01 Global Search; U02 Add/Edit Personal Task.

**Desktop:** Compact quiet sidebar and a legible main content region. No permanent AI chat column or forced multicolumn analytics grid. Supporting panels open only where justified by the frozen interaction contract.

**Mobile:** Four primary destinations in bottom navigation. Important academic content receives vertical priority; dialogs and AI may use full-screen surfaces. The same actions and academic identity carry over from desktop.

**Cross-screen invariant:** An academic item is visually and semantically the **same item** from Home, My Work, Courses, Updates, Search or assistant citations. No accidental differences in due date, subject name, source label, status or destination.

## 5. Visual foundation and compositional rules (frozen)

### 5.1 Surfaces and layout

- Default to **light mode** as the image-generation baseline.
- Warm-to-neutral off-white application background; white or nearly white content surfaces; fine, low-contrast borders.
- The main work area should look like a refined document/list workspace, **not a tiled business intelligence dashboard**.
- A compact sidebar (desktop) should visually recede. Prefer a light or lightly tinted surface over a dominant solid navy slab.
- Favor clear content blocks, lists and soft grouping over many independent cards; panels exist only when they improve scanning.
- Align headings, rows, icons, dates and calls-to-action to an underlying consistent spacing rhythm.
- No decoration without functional or branded purpose.

### 5.2 Typography

- Use an Inter/Geist-like sans serif: excellent clarity, moderate weight contrast, compact but readable metadata.
- Strong but restrained titles; avoid huge heroic greetings and oversized numbers.
- Task titles, course codes, deadlines and descriptions each have predictable hierarchy.
- Prefer typographic hierarchy and spacing to colored card backgrounds to establish importance.
- Treat legible real text as a quality gate, not an optional afterthought.

### 5.3 Color and states

**Frozen color behavior:** Mostly neutrals + limited Campus Blue for selected navigation, focused controls, primary CTAs and sparing accents. Use semantic colors only when needed and always with a text/icon cue.

**Working palette candidates (NOT approved production design tokens):**

| Role | Candidate | Status |
|---|---|---|
| Application background | `#F8F9FA` | Provisional value |
| Main surface | `#FFFFFF` | Provisional value |
| Primary text | `#1E293B` | Provisional value |
| Campus Blue | `#315FA6` | Provisional value |
| Quiet border | `#DCE4EF` | Provisional value |

The **behavior and restraint** above are frozen. Exact hexadecimal values, hover shades, shadow tokens and dark-mode palette are **not frozen** until actual S03 images are reviewed. Do not incorrectly label these provisional colors as finalized design-system tokens.

### 5.4 Icons, controls, radii and motion

- Icons: small, purposeful, consistent outline family (e.g., Lucide/Phosphor-like) with a unified stroke weight.
- Controls: clear active, hover, focus, disabled, loading and error styles; accessible text and hit targets.
- Corners: gently rounded but not inflated; small-to-moderate radius on rows, inputs and lightweight panels.
- Borders/shadows: restrained separators and fine borders; virtually no ornamental drop shadows.
- Motion: subtle and quick for navigation, overlays and completion; animation cannot be required to understand state.
- Secondary status styling must never crowd out task name or due date.

## 6. Home screen S03 — master visual reference contract

**S03 is the first reference to generate and approve.** It will establish the shared visual grammar for the other screens, without becoming the sole authority on screen behavior.

**Required content hierarchy (mobile and desktop):**

1. Compact app identity/navigation, global search and optional AI entry.
2. Modest greeting/heading + short contextual line.
3. **Next Up** as the most prominent functional section; two to four realistic academic items in a quiet, scannable list.
4. A restrained **This Week** preview linking to S04 calendar mode.
5. A brief **Latest Updates** preview linking to the appropriate details/updates flow.
6. Low-noise source/freshness cues, clearly differentiated from native personal tasks.

**Critical home interactions:**

| Affordance | Correct behavior |
|---|---|
| Task row/title | Opens **S05 item detail**, preserving origin/back context |
| Source CTA | Opens **original LMS externally**, when an authorized source link exists |
| See all work / Next Up | Navigates **S04 My Work** |
| Week preview | Navigates to **S04 calendar mode** |
| Update preview | Opens frozen update/item flow; unread state propagates to S08 |
| AI affordance | Opens **S09 contextual assistant**, not a new Home module |
| Search affordance | Opens **U01 search** |
| Course identity | Takes student to **S07** via the frozen course flow where linked |

**Composition anti-patterns:** three huge metric cards; donut charts, fabricated productivity percentages or graphs; permanent right-hand chat; excessive blue blocks; confusing duplicate deadlines in multiple equal-weight cards; visually dense enterprise admin panels.

## 7. Screen family continuity rules

| Screen | Linear-first appearance | Specific consistency requirement |
|---|---|---|
| S01 Sign In | Quiet, minimal form | Do not redesign into a marketing landing page |
| S02 Connect Sources | Simple provider rows and statuses | Display demo/available/planned/connected truthfully |
| S03 Home | Next Up foreground, lightweight secondary previews | Same item rows and dates as S04 and S05 |
| S04 My Work | Clean list; compact filter/status controls and list/calendar toggle | Two views of one dataset, not independent task collections |
| S05 Item Detail | Legible hierarchy for instructions, due date, course, source | Personal Done ≠ official LMS Submitted; source link is separate |
| U02 Add/Edit Task | Quiet overlay/sheet; minimal validated form | Save updates all surfaces; cancel does not mutate |
| S06 Courses | Lightweight course list/grid, not decorative catalog cards | Codes and course names match S07 and task metadata |
| S07 Course Workspace | Clear course title; compact Requirements/Materials/Updates local tabs | No LMS submission/grading features invented |
| S08 Updates | Chronological inbox-like rows and subtle unread indicators | Same announcements and read state as Home |
| S09 Assistant | On-demand, calm conversation; clean source chips | Citations and tool scope visible; no hallucinated access |
| S10 Settings & Connections | Clean settings sections with explicit connection state | No falsely connected API providers |
| U01 Search | Focused overlay with simple keyboard-friendly results | Result opens canonical S05 or S07 destination |

The design must cover loading, empty, personal-only, stale source, disconnection and error states when required by the original screen contract; **never hide missing integration behind a beautiful success state**.

## 8. Text, data and design-prompt integrity

- Use a **stable fictional academic dataset** across image references (courses such as NET101 / Information Management / DSA, assignment names, dates, announcement state). Dates and titles must match if the same item appears more than once.
- Avoid real student names, private course materials, credentials, and real institutional tokens.
- An image can demonstrate a **hypothetical connected** state only if explicitly labeled as conceptual/demo and not represented as a working integration.
- Do not add fabricated submission confirmations, AI action execution, grade predictions, LMS write flows, or impossible permissions.
- No brand/visual copying of Linear, screenshots as textures, or recreation of proprietary logos.
- Use text labels in addition to colors for urgency, source, completion and connectivity.

## 9. Image-generation instruction template (future use, not a request to render now)

Each future prompt should be a specialization of this common baseline:

```text
Design an original, high-fidelity QCU Academic Hub interface for [FROZEN SCREEN ID], [VIEWPORT], [STATE].
Visual authority: QCU_Academic_Hub_Frozen_Visual_Reference_Baseline_v1.0.md.
Structural and behavioral authority: QCU_Academic_Hub_Frozen_Screen_Structure_v1.0.md.
Primary visual foundation: Linear-inspired discipline in typography, quiet spacing,
compact light sidebar, understated rows and low-noise surfaces; NOT a Linear clone.
Theme: Quiet Academic, light neutral foundation, restrained Campus Blue,
modern and approachable but never corporate-heavy, childish, or flashy.
Screen goal, information order and visible actions: [FROZEN SCREEN CONTRACT].
Academic content: [CONSISTENT FICTIONAL DATASET]; honest source and freshness states.
Primary CTA and destination: [CANONICAL UX ROUTE].
Responsive behavior: [MOBILE OR DESKTOP CONTRACT].
Explicit exclusions: giant KPI cards, pointless charts, permanent chat column,
heavy navy sidebar, gradients, glassmorphism, illustration-heavy UI, copied assets,
extra navigation tabs or invented LMS submission workflows.
Deliver exactly one flat, legible, pixel-sharp app screenshot for this screen/state.
```

**No new UI images are approved by this document.** Image generation is the next separate step, after reviewing this written baseline.

## 10. Visual review and acceptance gate

Review **S03 mobile (390×844 target)** and **S03 desktop (1440×900 target)** as a paired set. Images may not match those pixel dimensions exactly; implementation should establish reliable responsive breakpoints separately.

Before approval, check:

- [ ] Visually unmistakable **Linear-first minimalist discipline**, not a copy.
- [ ] Quiet Academic brand and restrained Campus Blue feel coherent across both sizes.
- [ ] Next Up dominates attention; no vanity metrics or unrelated modules.
- [ ] Navigation and displayed content match frozen S03 / shared shell.
- [ ] Realistic text sizes, spacing, alignment, hierarchy and contrast.
- [ ] Desktop compact light sidebar; mobile four-destination bottom nav.
- [ ] AI remains an on-demand entry, never a permanent Home panel.
- [ ] Task rows, source CTA, personal status and due dates are unambiguous.
- [ ] Screens do not claim authorization or successful sync not established in implementation.
- [ ] The resulting visual grammar can be reused in S04/S05/U02 without contradictions.

**Approval sequence:** S03 references → accept/revise → derive explicit final design tokens, component patterns and responsiveness → create later screen references under `docs/design/references/` → implementation checks against UX + visual baseline.

## 11. Frozen versus intentionally open decisions

**FROZEN NOW:** Linear is the dominant foundation; Quiet Academic personality; task-first priority; light minimalist approach; compact quiet nav; neutral surfaces/Campus Blue restraint; contextual AI; no MyStudyLife aesthetics; cross-screen visual consistency; prohibited dashboard clichés; original QCU identity.

**OPEN UNTIL S03 REVIEW:** Exact hex colors, type scale, brand mark, final font selection, component dimensions, corner radii, shadows, responsive breakpoints, dark mode, subtle animations, reference illustrations (default none), final screen pixels.

**OUTSIDE THE VISUAL DOCUMENT:** New product features, route changes, official LMS access promises, schema changes, AI provider/data policy changes, new milestones, deployment arrangements. Those stay controlled by their existing frozen documents.

## 12. Change-control and handoff

This is the **approved visual-reference baseline** for upcoming ImageGen prompts. Future prompts and design reviews must cite it and respect the earlier frozen screen and implementation documents.

If a new visual idea would violate the baseline, propose the change explicitly with: reason, affected screen IDs, expected UX implications, and examples. Record the team's approval before replacing this document with v1.1 or a new version. **Do not silently drift from Linear-first Quiet Academic into generic SaaS dashboard design.**

**Next action:** Generate one S03 Home mobile reference and one S03 Home desktop reference from this baseline; review both before declaring production design tokens finalized.