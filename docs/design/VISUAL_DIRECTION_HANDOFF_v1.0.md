# QCU Academic Hub — Visual Direction Handoff v1.0

**Status:** DESIGN PREPARATION, not a new scope freeze  
**Date:** October 24, 2026  
**Authority:** [Frozen Screen Structure v1.0](../product/QCU_Academic_Hub_Frozen_Screen_Structure_v1.0.md) controls screen IDs, navigation, actions and states. [Implementation Plan v1.0](../product/QCU_Academic_Hub_Implementation_Plan_v1.0.md) controls stack, integrations, security and milestones.

## Goal

Provide a cohesive visual handoff for a **mobile-first, calm, minimalist, task-first academic companion**. Visual references will be generated later and must not redefine the product. Previously generated generic dashboard screenshots are **exploratory only**, not approved reference assets.

**Student's core questions:** What needs my attention? When is it due? Where are the original instructions?

## Fixed information architecture

**Four primary navigation destinations only:** S03 Home, S04 My Work, S06 Courses, S08 Updates.

**Global utilities (not main tabs):** S09 AI Assistant (contextual drawer on desktop, full-screen on mobile); U01 Global Search (overlay); S10 Settings & Connections (account path).

**Supporting screens:** S01 Sign In, S02 Connect Sources, S05 Academic Item Detail, S07 Course Workspace, U02 Add/Edit Personal Task.

**Responsive shell:** compact desktop sidebar; four-item bottom navigation on mobile; assistant is not a permanent dashboard column.

**Source truth:** Official assignment submission and grading happen in originating LMS; QCU Academic Hub can link to sources but does not submit for students.

## Shared design patterns (reusable across screens)

| UI pattern | Appears in | Contract that visuals must honor |
|---|---|---|
| Academic item row | Home, My Work, Course, Updates, Search | Same canonical item title, course, date, source and personal status; opens S05 |
| Source label and freshness | Item row, S05, S07, S09, S10 | Distinguish manual, authorized live, simulated/demo and stale source |
| Course identity | Work, detail, directory, course, Search, assistant | Same course code/name and source; no conflicting labels |
| Personal status | Work, detail, Home preview | To do / In progress / Done; never pretend Done = officially Submitted |
| Announcement read state | Home, Updates, item detail | Read/unread counts and states must agree |
| Contextual modal/drawer | S05, S09, U01, U02 | Back/Close restores origin, filters, scroll and list/calendar context where feasible |
| Task dates | Home, Work list/calendar, detail, AI | Identical due date and timezone; no invented deadlines |
| Source CTA | Any source-bearing item | Separate **Open source** target; opens original external LMS, not S05 |
| Failure and empty states | All screens | Accessible, actionable and honest about missing access/data |

**CTA language should remain consistent:** Open details; Open source; View course; Add task; Mark done; Connect; Reconnect; Disconnect; Ask AI.

## Screen-reference manifest (generation order)

Every reference must identify **screen ID + viewport + data state + entry context + primary CTA + destination**. These 14 planned compositions cover all **10 S-screens and 2 shared U-surfaces**; not all need to be generated before coding.

| Sequence | Screen reference | Must show | Main navigation / action |
|---|---|---|---|
| 01 | **S03 Home mobile — populated** | Greeting; Next Up (2–4 items) first; small This Week and Recent Updates; source freshness | Item → S05; week → S04 calendar; update → S05 |
| 02 | **S03 Home desktop — populated** | Same hierarchy, compact sidebar; no giant KPI grid or AI chat column | View all → S04; global AI → S09 |
| 03 | **S04 My Work mobile — list** | Filters, personal progress, item provenance, Add task | Item → S05; Add task → U02 |
| 04 | **S04 My Work desktop — calendar** | Same underlying items and due dates as list; explicit list/calendar toggle | Calendar item → S05; toggle changes mode only |
| 05 | **S05 Item Detail — assignment** | Course, instructions, due date, personal status, valid source | Open source → external LMS; course → S07; AI → S09 |
| 06 | **U02 Add/Edit Personal Task** | Required title, optional course/due date, notes, priority and status | Save → original screen with refreshed item; Cancel → no mutation |
| 07 | **S06 Courses directory** | Course names/codes, source and relevant workload summary | Course → S07 |
| 08 | **S07 Course Workspace** | Requirements / Materials / Updates local tabs, course header and source | Item → S05; course-scoped AI → S09 |
| 09 | **S08 Updates** | Announcements and actual changed records, timestamps, unread state | Update → S05; read status syncs with Home |
| 10 | **S09 AI Assistant** | Visible All courses/course/item scope, answer with source links, composer | Citation → S05 or S07; Close → origin |
| 11 | **U01 Global Search** | Search over accessible academic metadata, item types and courses | Item → S05; Course → S07 |
| 12 | **S10 Settings & Connections** | Realistic provider status, Last synced, Connect/Reconnect/Disconnect | OAuth where implemented; Back → origin |
| 13 | **S02 Connect Sources** | Connected/available/planned state, permissions summary, manual fallback | Skip/Continue → S03 |
| 14 | **S01 Sign In** | Minimal student-friendly auth and safe error state | New login → S02; returning → S03/deep link |

**Variants to verify after master compositions:** S03 empty/manual-only; S04 filtered-empty or undated task; S05 personal task or unavailable source; S07 empty materials/stale data; S08 all-read; S09 no evidence/error; S10 expired authorization. The reference set must also capture loading and permission-safe unavailable behavior, at least in documentation.

## Screen production sequence

- **Pass A — visual anchor:** Review S03 mobile + desktop together. Choose brand treatment, typography, spacing, task-row, navigation and accessible component conventions. **Only after approval** document fixed design tokens.
- **Pass B — primary task flow:** S04 list/calendar → S05 detail → U02 task editor. Use **the exact same fictional assignment** in every image; verify the status, due date, CTA and back behavior.
- **Pass C — academic context:** S06 Courses → S07 Course → S08 Updates; share source labels and unread semantics.
- **Pass D — utilities/onboarding:** S09 Assistant, U01 Search, S10 Settings, S02 Setup, S01 Sign In.
- **Pass E — state QA:** Empty, stale, failed, disconnected, no-permission and mobile/desktop responsiveness; no decorative buttons.

## Reference assets and naming

- Primary **composition targets**: mobile **390×844**, desktop **1440×900**; actual rendered output may vary, verify in implementation.
- Approved mockups should later go to **docs/design/references/** with names like **S03-home-mobile-populated-v01.png**, **S04-work-desktop-calendar-v01.png**, and a future REFERENCE_INDEX.md recording status, approval, and linked frozen ID.
- Do not commit every exploratory generation or let an image imply authorization, integration, official submissions or completed features.
- Reuse a **fictional, consistent demo dataset** across all image prompts (same courses, task IDs/titles, dates, announcement states and source labels). Do not send real student data into image or model prompts.

## Per-screen image prompt contract

```text
Product: QCU Academic Hub; student academic companion, not an LMS replacement
Frozen authority: docs/product/QCU_Academic_Hub_Frozen_Screen_Structure_v1.0.md
Screen ID + name:
Viewport + state:
Entry context + current primary navigation:
Primary student task:
Content hierarchy (from frozen screen):
Exact visible academic item fields, consistent with other references:
Primary action → frozen destination:
Secondary actions → frozen destinations:
Source provenance and freshness labels (demo, personal, authorized, stale):
Back/Close state:
Excluded features: official in-app submission, extra main tabs, charts without purpose,
  huge KPI cards, permanent assistant panel, fake connected services
Approved design tokens: [fill ONLY after Pass A approval]
```

## Visual acceptance gate

Approve images only when layout hierarchy, navigation, interactions, source labels, dates, and data identity are consistent across the entire screen set. For any conflict, **correct the image first**. Changing the frozen screen behavior requires an explicit documented scope decision; a pretty generated screenshot does not override the frozen contract.

## Intentionally not finalized here

Logo, precise Campus Blue palette, typography, spacing/radii, light/dark support, decorative assets, animation, exact responsive breakpoints, visual image outputs. These should be resolved as **Design System / Visual Direction v1.0** after reviewing Pass A references. This document neither installs dependencies nor adds new product features.