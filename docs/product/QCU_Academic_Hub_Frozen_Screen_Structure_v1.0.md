# QCU Academic Hub — Frozen Screen Structure & UX Flow Contract

**Version:** 1.0  
**Status:** FROZEN for screen mapping and UI/UX reference generation  
**Frozen on:** October 24, 2026  
**Audience:** Project team, product/design contributors, and technical lead  
**Document type:** Product information architecture and user-interaction specification  
**Not included yet:** Final technology stack, database schema, connector implementation decisions, development milestones, and delivery estimates

> **Product definition:** QCU Academic Hub is a student-facing academic companion that brings accessible requirements, deadlines, announcements, and learning-resource references into one organized workspace. It supports personal task management and source-grounded academic assistance while leaving official submission and grading inside the originating LMS.

## 0. Freeze statement and interpretation

This document is the **single agreed reference for the MVP's screen structure and intended behavior**. It freezes **what users can reach, what each screen shows, what each visible action is supposed to do, and how context and state carry across screens**. It deliberately does **not** freeze visual pixel styling, backend technology, integrations that have not been authorized, or a development sequence.

**Frozen product boundary:**

- **Audience:** Students first. QCU is a *proposed* institutional client, not a confirmed purchaser or deployment sponsor.
- **Experience:** A minimal academic productivity workspace, not a replacement for Google Classroom, Teams, Canvas, or university administrative systems.
- **Navigation:** Exactly four primary destinations: **Home**, **My Work**, **Courses**, **Updates**.
- **Global utilities:** **AI Assistant**, **Search**, **Settings & Connections**. These are not additional primary navigation destinations.
- **Supporting surfaces:** **Sign In**, **Connect Sources**, **Academic Item Detail**, **Course Workspace**.
- **Official actions:** The hub can link to the originating LMS. **Official submission, grading, and instructor-side course editing are outside the MVP**.
- **Integration truthfulness:** Only authorized and successfully retrieved information may be presented as synchronized. Manual information and sample/demo information must be distinguished from live LMS data.

**Design baseline:** Mobile-first, restrained, calm, task-first, and transparent about information sources. Screen structure remains the same across desktop and mobile; only presentation/adaptation changes.

---

## 1. Navigation map (canonical)

### 1.1 Primary destinations

| ID | Destination | Navigation label | Core student question |
|---|---|---|---|
| S03 | Home | Home | “What needs my attention now?” |
| S04 | My Work | My Work | “What do I need to do, and when?” |
| S06 | My Courses | Courses | “What is happening in this subject?” |
| S08 | Updates | Updates | “What has been announced or changed?” |

### 1.2 Supporting screens and utilities

| ID | Surface | How users arrive | Exit behavior |
|---|---|---|---|
| S01 | Sign In | Unauthenticated entry / expired session | Successful sign-in → S02 for new setup, otherwise S03 (or safe original deep link) |
| S02 | Connect Sources | First-use setup, or explicit connection setup | Continue/Skip → S03; change sources later in S10 |
| S05 | Academic Item Detail | Task/announcement/resource result from any destination or AI/Search | Close/Back → originating context; navigate to course, source, or relevant work view |
| S07 | Course Workspace | Course card, subject link, Search, AI source link | Back → S06 or original context; switch internal course tabs |
| S09 | AI Assistant | Global assistant action, contextual “Ask AI” | Dismiss → same previous screen and scroll/filter state |
| S10 | Settings & Connections | Profile/account menu or setup management link | Back → original destination; manage sources and preferences |
| U01 | Global Search | Global search affordance | Select result → S05/S07; dismiss → original screen |
| U02 | Add/Edit Personal Task | “Add task” from S04 or a contextual shortcut | Save → return to original screen with data refreshed; Cancel → no changes |

**Important:** U01 and U02 are overlays/sheets, not new primary pages. S05 is a **single reusable item-detail pattern** with type-specific content. S09 opens as a **drawer on spacious desktop layouts** and **full-screen on mobile**. The top-level map should not grow to fit minor utilities.

### 1.3 Canonical screen-to-screen map

```text
Unauthenticated
  S01 Sign In
     ├─ new student / first setup ──> S02 Connect Sources ──> S03 Home
     └─ returning student ───────────────────────────────> S03 Home

Authenticated shell
  ├─ S03 Home
  │     ├─ next-up item ──────────────> S05 Academic Item Detail
  │     ├─ weekly overview ──────────> S04 My Work [calendar view]
  │     └─ recent update ────────────> S05 Detail [announcement variant]
  ├─ S04 My Work [list ↔ calendar]
  │     ├─ task ──────────────────────> S05 Detail
  │     └─ add task ──────────────────> U02 Add/Edit Personal Task
  ├─ S06 Courses ──> S07 Course Workspace
  │                              └───> S05 Detail
  └─ S08 Updates ──> S05 Detail [announcement/change variant]

Global, from any authenticated screen
  U01 Search ────────────────────────> S05 Detail or S07 Course Workspace
  S09 AI Assistant ──────────────────> source-linked S05 Detail / S07 Course
  S10 Settings & Connections ────────> setup / sync state / disconnect

From S05, where applicable
  ├─ View course ────────────────────> S07 Course Workspace
  ├─ Open original source ───────────> authorized original LMS in new tab/app
  └─ Back/Close ─────────────────────> prior screen, preserving user context
```

### 1.4 Suggested conceptual addresses (not a technology commitment)

Use stable conceptual identities during screen mapping: `home`, `work`, `courses`, `course-detail`, `updates`, `item-detail`, `assistant`, `connections`, `sign-in`, `connect-sources`. Route naming and framework-specific URLs are **not** frozen by this document.

---

## 2. Global navigation and shared UI behavior

### 2.1 Shared authenticated app shell

- **Desktop:** Compact left-side primary navigation; main content area; small global actions for Search, AI Assistant, and account/settings. No permanent assistant column.
- **Mobile:** Bottom navigation for the four primary destinations; Search and AI accessible near the top or as discreet global actions; Settings in the account/profile menu. Never squeeze desktop sidebar contents into mobile.
- The current primary destination remains highlighted while visiting its supporting detail screen; where that is ambiguous (for example opening a result from global Search), preserve the last primary destination until the user deliberately changes it.
- App name and visual system remain consistent: **QCU Academic Hub** (the abbreviated “QCU Hub” is acceptable for narrow surfaces only).
- Shared display conventions for **course name/code**, **due date and timezone**, **source platform**, **personal progress**, and **connection/sync state** must not change between screens.

### 2.2 Universal interaction rules

1. **A card/list row opens one predictable detail destination**; nested controls such as “Open source” have separate click targets and must not accidentally trigger the card.
2. **Back/Close restores context:** the previous screen, scroll position, selected filters, and list/calendar mode where feasible.
3. **External links are explicit:** “Open in Google Classroom,” “Open in Teams,” or “Open original source.” They open the provider; they do not imply submission occurred in QCU Academic Hub.
4. **Data changes carry everywhere:** a locally updated task appears consistently in Home, My Work, its Course Workspace, and any relevant AI response. No stale duplicate versions of the same academic item should be displayed in different places.
5. **Separate school submission from personal progress:** “Mark done” modifies the student's *personal* task state only. LMS-reported submission status, if available, is displayed separately and never overwritten by that action.
6. **No fictional data:** never present simulated sources as real connections. If a source is missing, show an honest no-data state or a manual task option.
7. **Currentness is visible:** data previously imported from a disconnected or failed source needs a visible “Last synced” / “Needs reconnecting” context; never imply fresh synchronization.
8. **Permissions govern every entry point:** item access is checked even when opened from Search, a saved deep link, an assistant citation, or a notification.
9. **Action feedback:** saving, loading, syncing, disconnecting, and failing must provide a clear outcome and safe retry/cancel behavior.
10. **One concept, one label:** use the same verbs across surfaces (e.g., **Open details**, **Open source**, **Mark done**, **Add task**, **Connect**, **Reconnect**).

### 2.3 Shared academic item vocabulary

An **academic item** is any of: **assignment**, **activity**, **announcement**, or **learning resource**. Not every type has a due date or personal progress.

- **Common visible metadata where available:** title, course, item type, originating platform/manual origin, original URL, creation/update time, last sync time, and description/preview.
- **Deadline-bearing items:** due date/time, personal progress, priority, and optional source submission status.
- **Announcements:** course, source, published/updated time, read/unread state, and content preview.
- **Resources:** title, course, file/link type, originating platform, source link, and available description. The MVP does not promise full-document content extraction.
- **Manual tasks:** clearly labeled **Personal task**; may have an optional course and deadline; do not display nonexistent LMS metadata or an Open Source button.

**Priority** expresses a planning aid, not an AI claim about academic importance. Automatically suggested urgency, if ever added later, must be distinguishable from a student's explicit priority selection.

### 2.4 Shared labels and status semantics

| Concept | Label | Meaning / behavior |
|---|---|---|
| Personal task state | To do / In progress / Done | Student-managed progress, local to the hub |
| Official submission | Submitted / Not submitted / Unknown | Only when source data explicitly provides a reliable state; never inferred from “Done” |
| Source connection | Connected / Syncing / Needs reconnect / Not connected | Connection health, not evidence that every resource was retrieved |
| Data provenance | Google Classroom / Teams / Canvas / Personal task / Imported file | Where the displayed record originated |
| Source freshness | Last synced [time] / Not synced yet | Report factual timestamps or absence, not “Live” without proof |
| Update read state | Unread / Read | Per-student feed state; source announcement contents do not change |
| Due state | Upcoming / Due soon / Overdue / No due date | Date-derived and consistent across views |

**Do not collapse:** `Done` ≠ `Submitted`; `Connected` ≠ `All content synchronized`; `No tasks shown` ≠ `Nothing is due` when a source is disconnected.

---

## 3. Screen specifications (frozen)

The fields below are the **minimum screen contracts** for UI generation and later component planning. Exact visual positioning, typography, colors, animation, and technical realization remain unfrozen.

### S01 — Sign In

**Purpose:** Secure entry into a student's private workspace.

**Must show:** App identity, succinct product value, a supported sign-in entry, privacy/context statement, and a clear error state. Authentication methods are to be determined later; designs must not promise a QCU single-sign-on integration unless confirmed.

**Actions and navigation:**

- **Sign in** → authenticated session; first-time setup goes to S02, returning user goes to S03 or an authorized requested detail.
- **Retry** → repeats a failed sign-in attempt without discarding unrelated context.
- No academic content or personal records should appear before authentication.

**Required states:** Idle, authenticating, failed/cancelled, authenticated transition.

### S02 — Connect Sources / First-Use Setup

**Purpose:** Help the student understand how academic records arrive without blocking all application use.

**Must show:** Supported source connections *only where actually available*, status per source, a short explanation of the permissions requested, **Continue without connecting**, and the alternative to manually create tasks.

**Actions and navigation:**

- **Connect [provider]** → approved external authorization flow; success updates connection status; failure remains on S02 with guidance.
- **Continue to Home** → S03, whether one source is connected or no source is available.
- **Skip for now** → S03, with honest empty states and an Add task path.
- Source management after onboarding is always available through S10.

**Required states:** No sources, authorization in progress, connected, authorization blocked, connection error, skip state.

**Guardrail:** A provider without a usable, authorized implementation should be shown as **Unavailable / Planned** if mentioned at all, not as a clickable working connector.

### S03 — Home

**Purpose:** Answer “What needs my attention now?” with minimal cognitive load.

**Must show, in this order:**

1. Compact greeting and date/context.
2. **Next Up:** a short ordered preview of actionable deadline-bearing items (approximately 2–4), each with title, course, due date, provenance.
3. **This Week:** compact overview/link into S04 calendar—not a full competing calendar.
4. **Recent Updates:** one or two announcements/changes with links into their details or Updates.
5. A discreet indication when important source data is stale or unavailable.

**Actions and navigation:**

- **Select Next Up item** → S05 corresponding item.
- **View all tasks** → S04 list.
- **View week / calendar** → S04 calendar with relevant week.
- **Select recent announcement** → S05 announcement variant; it becomes read on opening.
- **View all updates** → S08.
- **Ask AI** (global) → S09; no permanent assistant panel.

**Required states:** Populated, no upcoming tasks, no imported/created data, some disconnected sources, initial loading, error.

**Avoid:** KPI dashboards, unrelated analytics, huge month calendars, full chatbot transcript, duplicate representations of the same item.

### S04 — My Work

**Purpose:** A unified workspace for reviewing and managing deadline-bearing academic responsibilities.

**Must show:** Persistent **List / Calendar** mode switch, consistent filter controls (course, due interval, personal state, source), a clear **Add task** action, and scannable items with source attribution. List and calendar use the *same underlying student-visible items*.

**Actions and navigation:**

- **List / Calendar** → changes presentation only; doesn't create different task collections.
- **Filter / Sort** → updates visible results and, on return from detail, restores the selection.
- **Select item** → S05.
- **Add task** → U02; Save creates a **Personal task** and updates S03/S04/S07 where relevant.
- **Mark done / In progress / To do** → updates **personal progress only**; appears across all screens.
- **Open original source** (when available) → provider in new tab/app; does not change task state automatically.

**Required states:** List populated, calendar populated, no tasks, no results after filtering, tasks without due dates, source-sync warning, editing/saving failure.

**Calendar behavior:** Display tasks on dates that have a known due date; tasks without dates remain accessible in list view. A calendar item opens S05. Use the same date/time labels as Home and detail.

### U02 — Add / Edit Personal Task (shared sheet)

**Purpose:** Let students account for requirements not available through supported sources.

**Fields:** Task title (required); course (optional); due date/time (optional); notes; personal priority; personal status.

**Actions:** **Save** returns to initiating context and refreshes relevant views; **Cancel/Close** discards uncommitted changes (confirm only if meaningful unsaved changes). **Edit/Delete** are available for personal tasks, with delete confirmation. Imported source-owned academic content is not edited as though the student controls its official records.

**Required states:** New, edit, validation error, unsaved changes, save failure.

### S05 — Academic Item Detail (reusable detail surface)

**Purpose:** Give one reliable place to understand an item, act on it personally, and find the original context.

**Shared header:** Title, type, course, provenance, and Close/Back. Contextual sections depend on item type.

**For assignment/activity:** Full available instructions/summary, due date, source URL if available, personal progress controls, personal notes or priority when supported, **official submission status only if verified**.

**For announcement:** Full available announcement text or preview, publish/update time, course/source link, read state. No irrelevant progress checkbox.

**For learning resource:** Resource title/type, accessible description, origin, original link; no fabricated AI-indexed text or task-completion control.

**Actions and navigation:**

- **Open source** → original LMS page/resource only if a valid URL exists.
- **View course** → S07 corresponding course.
- **Update personal progress** → persists; reflected in Home, My Work, and relevant course views.
- **Ask AI about this** → S09 with the item as context; assistant can only use permitted, available information.
- **Back/Close** → originating route and preserved filter/scroll context; for a direct deep link, fall back to its Course Workspace or My Work/Updates as appropriate.

**Required states:** Assignment, activity, announcement, resource, manual task, source unavailable, deleted/unavailable item, loading/error.

**Important:** “Open original source” is **not** “Submit assignment.” No submission button should appear inside S05 for imported items in the MVP.

### S06 — My Courses (directory)

**Purpose:** Make the student's subjects easy to find.

**Must show:** Course list/cards with recognizable code/name, source and/or Personal label, and lightweight counts of relevant pending items if available. Basic search/filter is acceptable, but avoid academic analytics charts.

**Actions and navigation:**

- **Select course** → S07.
- **Search course** → filters directory or uses U01 global Search; retain consistent search semantics.
- **Open connections** (contextual, when empty/unlinked) → S10.
- Course entries must not promise official enrollment management. For manually tracked tasks, a personal course may be created/selected only if the later implementation includes that minimal mechanism; otherwise an uncategorized “Personal” bucket is sufficient.

**Required states:** Courses present, no courses, disconnected sources, loading/error.

### S07 — Course Workspace

**Purpose:** Bring one subject's requirements, learning materials, and announcements into a coherent context.

**Must show:** Course title/code, provider/source attribution, optional last-sync context, three local subviews **Requirements / Materials / Updates**. No independent chat feed or full LMS controls.

**Actions and navigation:**

- **Requirements item** → S05 assignment/activity variant.
- **Materials item** → S05 resource variant or **Open source** when appropriate.
- **Update item** → S05 announcement variant.
- **Ask AI about this course** → S09 with `course` context; context displayed clearly and removable.
- **Back** → S06 or original context if navigated via Search/AI.
- **Change course** → return to S06; course tabs remain local to S07.

**Required states:** Each tab populated and empty, mixed availability, stale synchronization, course no longer accessible.

**Rule:** A course's requirement row and the matching item in My Work open the **same underlying S05 detail**, not separate contradictory versions.

### S08 — Updates

**Purpose:** Let the student catch up on announcements, newly retrieved academic items, and material changes.

**Must show:** Reverse-chronological feed with course, type, source, short preview, timestamp, read/unread distinction, and light filtering (All / Unread / Course). When relevant, a change should say *what changed* (for example due date) based on actual data—not a speculative comparison.

**Actions and navigation:**

- **Open update** → S05 announcement or affected academic-item detail; marks the feed event read for the current student.
- **Mark as read** (where offered) → updates unread count and the Home preview.
- **Filter** → keeps feed scope visible; preserve it on return from S05.
- **Open source** where valid → external original LMS.

**Required states:** New updates, all read, no updates, source unavailable, loading/error.

**Rule:** Updates and the Home “Recent Updates” widget refer to the **same feed events**. An unread count must not disagree between surfaces.

### S09 — AI Academic Assistant (global contextual surface)

**Purpose:** Help students find, understand, and organize information already available to their authorized workspace.

**Presentation:** Desktop side drawer/sheet; mobile full-screen; opens from any authenticated screen without changing the currently active primary destination.

**Must show:** Simple conversational area, clear composer, compact suggested prompts, explicit current scope (e.g., **All courses**, **NET101**, or **This assignment**), evidence/source references when giving record-based answers, and a way to close/return.

**Initial supported intents:**

- “What is due this week?”
- “Which NET101 requirements are still on my personal to-do list?”
- “What changed in my courses recently?”
- “Where can I find the learning material for [subject/topic]?” (limited to available metadata and authorized content)

**Actions and navigation:**

- **Open assistant** → retains originating screen.
- **Send prompt** → assistant consults permitted academic records/tools; answer identifies unavailable or stale data where material.
- **Select source citation** → S05 or S07 within the app, or a clearly labeled external original source; returning restores assistant context when practical.
- **Scope chip: All courses / course / item** → scope is visible and can be changed or cleared; no invisible course-specific filtering.
- **Close** → exact prior screen context; assistant never marks tasks as submitted or makes official LMS changes.

**Required states:** New conversation, responding, sourced answer, no matching records, insufficient access, connection stale, error.

**Safety contract:** Do not fabricate dates, materials, source quotes, LMS access, or confirmed official submission. No autonomous edits/submissions. The assistant can help with planning but is not the authority for official course records.

### S10 — Settings & Connections

**Purpose:** Transparent management of student's sources, account details, and basic display preferences.

**Must show:** Student account/profile; available connector list; per-connector current status; last successful sync where known; clear **Connect**, **Reconnect**, and **Disconnect** actions; explanation of source access/data limitations. Basic notification/preferences controls may be shown only where implemented.

**Actions and navigation:**

- **Connect** → provider authorization; on success state updates here and throughout the app.
- **Reconnect** → fresh authorization; previous data not silently claimed fresh while reauthorization is pending.
- **Disconnect** → confirmation and stop future reads; any retained previously imported data must be disclosed and follow the later privacy/data-retention policy.
- **Return to app** → prior destination; data indicators update accordingly.
- **Sign out** → S01; private content disappears from the authenticated shell.

**Required states:** Mixed source states, no connected sources, authorization denied, sync error, disconnect confirmation, signed-out transition.

### U01 — Global Search (shared overlay)

**Purpose:** Find an academic item or course without hunting through sections.

**Searchable scope:** Student-authorized courses and their locally available tasks, announcements, and resource metadata. Not a promise of searching every word inside remote documents, chats, or unconnected platforms.

**Actions and navigation:**

- **Open Search** → overlay from any authenticated screen, with focus in search field.
- **Select academic item** → S05.
- **Select course** → S07.
- **Close** → underlying screen and context unchanged.
- Search results always show enough context to distinguish course/type/source.

**Required states:** Empty query, results, no results, source stale, error.

---

## 4. Master action and state propagation contract

This table defines the **same behavior regardless of which screen contains a particular action**.

| Control / action | Locations | Expected transition or effect | Changes elsewhere |
|---|---|---|---|
| Select academic item | Home, My Work, Course, Updates, Search, AI citation | Open **S05**, same item identity | None merely from viewing, except viewing an update marks its feed event read |
| Select course | Courses, item detail, Search, AI citation | Open **S07** | Course context preserved until changed |
| View all tasks | Home | Open **S04 list** | Same data as Home preview |
| View week / calendar | Home, My Work | Open **S04 calendar** focused appropriately | No data mutation |
| Add task | My Work and relevant context shortcut | Open **U02** | Saved task appears in all applicable views; no original-LMS linkage invented |
| Change personal task state | My Work, S05 | Persist To do/In progress/Done | Home priority preview, My Work, Course, and AI retrieval agree |
| Open original source | S05, eligible list/update/resource items | Navigate externally to known LMS URL | No implied submission or personal completion |
| Open update | Home, Updates | Open **S05** corresponding event/item | Feed read state and counts update consistently |
| Ask AI | Shared shell, S05, S07 | Open **S09**, with explicit context | Underlying academic data unchanged |
| Open AI citation | S09 | Open **S05/S07** or labeled external source | Back returns to conversation context if practical |
| Search | Shared shell | Open **U01**; result resolves to S05/S07 | No mutation |
| Connect/reconnect/disconnect | S02, S10 | Start consent or connection management flow | Connection indicators and synchronization disclaimers update everywhere |
| Back/close | All detail/overlay views | Restore originating view and state | No unintended changes |
| Sign out | S10 | Return to S01 | Inaccessible authenticated screens and private data |

### 4.1 Cross-screen consistency invariants

- **One academic item = one identity:** Never show differing due dates or titles in Home, My Work, Courses, Search, and AI for the same current record.
- **One progress state per student/item:** A student marking an item Done from S05 sees it Done in My Work and Courses. The official LMS status remains separate.
- **One feed read state:** Reading an announcement via Home immediately updates the unread count in Updates and Home.
- **One course context:** Opening NET101 from My Courses and opening NET101 from an assignment must lead to the same course workspace.
- **One connection status:** When Teams requires reconnecting, every place that depends on its synchronized data uses the same truthful source state.
- **One timezone/date convention:** A due date cannot appear on different calendar days in list vs calendar because of inconsistent timezone handling. Use the student-visible local timezone convention; the exact storage representation is not frozen here.
- **One resource interpretation:** A learning material is a reference unless its content was actually retrieved with authorization. An AI source link must correspond to a real accessible resource or clearly say access is unavailable.
- **No hidden writes:** Viewing, opening external LMS links, filtering, AI queries, or changing tabs must not change assignment status or make submissions.

---

## 5. Key user journeys (screen-to-screen)

### J01 — First-time student, no LMS access available

1. **S01** → sign in successfully.
2. **S02** shows available sources and honest connection limitations.
3. Student taps **Skip for now** → **S03 Home** empty state explains that no academic data is available yet.
4. Student taps **Add task** → **U02**; enters a title, optional course, due date.
5. **Save** → Home's Next Up shows relevant item; **S04 My Work** shows the same task; optional course grouping appears consistently.
6. Student opens it → **S05** with Personal task label and **no** original-LMS button.

**Success criterion:** Product is still useful without deceptive claims of automated synchronization.

### J02 — Connected student reviews a deadline and follows the source

1. **S03 Home** shows an actual imported NET101 item with a due date.
2. Selecting it opens **S05** with instructions available from the integration, source platform, and due date.
3. Selecting **View course** opens **S07** NET101; the same item appears under Requirements.
4. Selecting the item returns to **S05** for the same record.
5. Selecting **Open original source** opens the LMS provider; the hub does **not** claim it was submitted.
6. Back returns to the previous in-app context.

**Success criterion:** Item and course identity never fork; external LMS remains authoritative.

### J03 — Student plans the week and changes personal progress

1. **S03** → View week → **S04 Calendar**.
2. Select an assignment → **S05**.
3. Mark **In progress** or **Done** as personal progress.
4. Close → **S04** retains calendar week and reflects updated status.
5. Switch to List; state is unchanged. Return to **S03** and preview reflects the same status.

**Success criterion:** List, calendar, Home, and detail share a single interpretation of user progress.

### J04 — Student receives an announcement and asks the assistant

1. **S08 Updates** shows a new course announcement, marked **Unread**.
2. Student opens it → **S05 announcement detail**; its update event becomes **Read**.
3. Student taps **Ask AI about this** → **S09** visibly scoped to the announcement.
4. Assistant provides a source-grounded explanation or states the missing information.
5. Student taps a source reference → valid S05/S07 route or original provider link.
6. Close assistant / Back preserves the originating context; S08 unread count is updated.

**Success criterion:** No irrelevant task controls on announcements; AI context is explicit; read state stays synchronized.

### J05 — Connector stops syncing

1. A previously connected source changes to **Needs reconnect**.
2. **S03**, **S04**, and **S07** can display previously retrieved items only with appropriate freshness warnings.
3. Student uses **S10** to reconnect or disconnect.
4. On success, status and last successful sync update; on failure, the warning remains.
5. The assistant does not describe old content as freshly verified.

**Success criterion:** Broken integration doesn't silently look like a complete, current academic picture.

### J06 — Search, direct link, and return behavior

1. Student starts in **S06 Courses** with a selected filter/scroll position.
2. Opens **U01 Search**, finds an assignment, and opens **S05**.
3. Back returns to **S06** without losing the filter/scroll state.
4. A copied/deep-linked S05 opened from a fresh session routes through sign-in when needed, then to that authorized detail; denied access shows a safe unavailable state.

**Success criterion:** The source of navigation never changes access rights; Back is predictable.

---

## 6. Screen states and failure handling inventory

| Surface | Happy path | Empty/no-access | Error/stale response |
|---|---|---|---|
| S01 Sign In | Authorized | Not applicable | Retry/cancel authentication clearly |
| S02 Connect Sources | Successful connection | Skip and continue | Denied/blocked; do not mislabel as connected |
| S03 Home | Prioritized items and updates | Explain empty workspace + Add task | Show source-sync issues and honest freshness |
| S04 My Work | Shared list/calendar of tasks | Empty list or filtered no-results | Preserve user changes; retry failed load/save |
| U02 Task editor | Valid personal task saved | Not applicable | Field validation and safe retry |
| S05 Item Detail | Correct typed detail + source | Resource unavailable / no URL | Missing/denied item; safe return |
| S06 Courses | Actual course directory | No courses / manual-only | Show source failures honestly |
| S07 Course | Requirements/Materials/Updates | Tab-specific emptiness | Course access revoked or stale sync |
| S08 Updates | Announcements and changes | All read or no updates | Failed feed retrieval/partial sources |
| S09 Assistant | Source-grounded answers | No available records or answer | Explain unsupported scope, stale sources, tool failure |
| S10 Connections | Accurate statuses | No connected sources | Reauth needed, disconnect/consent failure |
| U01 Search | Relevant scoped results | Nothing found | Search failure, stale source warning |

**Cross-cutting:** Include loading placeholders; no dead or decorative buttons; appropriate focus and keyboard accessibility; descriptive empty states; explicit source identity; confirm destructive operations. For generated references, choose only states that are actually part of the frozen model.

---

## 7. Responsive behavior and visual mapping constraints

The **content hierarchy and behavior are frozen; the exact layout and design tokens are not**.

| Concern | Desktop | Mobile |
|---|---|---|
| Primary navigation | Compact left sidebar | Four-item bottom navigation |
| Home | One dominant Next Up list, supporting week and updates sections | Vertically stacked, Next Up first |
| My Work | Spacious list; calendar toggle | List first; calendar toggle remains available |
| Course Workspace | Course header + Requirements/Materials/Updates local tabs | Same tabs, scrollable if needed |
| Item Detail | Drawer or focused detail panel | Full-screen detail, explicit back |
| Assistant | Dismissible side drawer, never permanently occupying core workspace | Full-screen contextual conversation |
| Search | Search overlay/palette | Search screen-like overlay/sheet |
| Task editor | Modal/drawer | Bottom sheet or full-screen editor |
| Connections | Settings destination | Same information stacked and touch-friendly |

**Visual guardrails:** minimal surface hierarchy; compact source/status pills only when relevant; accessible text and tap targets; no fake analytics; no full-size AI panel on Home; no duplicative calendars; one dominant task-focused zone per screen; avoid reproducing Microsoft Teams or Google Classroom branding as the product's own design.

### Reference-generation checklist (use for every screen image)

Before generating or implementing a reference image, specify:

1. **Screen ID and state** (e.g., `S04 / calendar / populated`).
2. **Viewport** (desktop or mobile).
3. **Entry context** (from Home, Course, Search, or first use).
4. **Primary task and CTA**, plus the secondary navigation targets.
5. **Data provenance** (personal, connected, sample) and which provider statuses are allowed to be shown.
6. **Visible item fields and status semantics** consistent with §2.3–2.4.
7. **Back/close behavior** consistent with §4.
8. **What must NOT appear** from the exclusions in §8.

**Image-generation rule:** Visual references may depict realistic *sample* academic records, but they do not establish real integrations, functional connections, or backend completion. Product behavior is defined here, not inferred from generated artwork.

---

## 8. Out of scope for the frozen MVP

- Full LMS replacement, live course delivery, official assignment submission, grading, instructor authoring, and gradebook synchronization.
- In-app messaging, video meetings, teacher discussion threads, and class chat clones.
- University-wide administrative dashboards, procurement tools, and faculty workflows.
- A promise of fully synchronized Google Classroom + Teams + Canvas without authorized API access.
- Browser scraping or bypassing institution policies as a substitute for legitimate integration.
- Unrestricted AI actions, automatic submission, email sending, or cross-account data access.
- Full-text search of every external PDF, attachment, channel message, or document without actual authorized ingestion.
- Multiple additional primary navigation tabs, decorative dashboard analytics, complex gamification, and unrelated social features.

**Conditional capability:** A functional first-party LMS connector is an intended feasibility target, but **the provider, access/consent, and implementation remain unconfirmed**. If live source access fails, manual/CSV data plus an explicitly labeled integration-ready demonstration is an honest fallback—not evidence that live cross-LMS sync works.

---

## 9. UX acceptance and cross-screen test cases

Use this as the minimum shared test contract later. The exact automated test framework is **not yet chosen**.

| ID | User action | Expected outcome |
|---|---|---|
| UX-01 | Sign in for first time | S02; can connect or skip without dead end |
| UX-02 | Skip all sources, add a personal task | Task visible consistently in Home/My Work and relevant course grouping |
| UX-03 | Open a Home assignment | Correct S05 detail with identical title/course/due date/source |
| UX-04 | Open the same assignment from Course and My Work | Same academic item and personal state |
| UX-05 | Mark imported task Done | Only personal progress changes; LMS submission untouched |
| UX-06 | Switch list ↔ calendar | Same deadlines, same task identity and user status |
| UX-07 | Open Update from Home | S05 event detail; unread indicators update across Home/Updates |
| UX-08 | Use Search to open item, then Back | Original destination/filters restored where feasible |
| UX-09 | Ask AI with course/item context | Explicit scope, authorized source-grounded answer, clickable evidence |
| UX-10 | No matching AI sources | Clear limitation response; no invented academic detail |
| UX-11 | Source loses authorization | Stale/reconnect state appears consistently; no “fresh” claims |
| UX-12 | Tap Open source | Correct external provider when valid; does not change completion/submission |
| UX-13 | Open direct item link without access | Authenticate or show permission-safe unavailable state |
| UX-14 | Disconnect source | Stops future retrieval; retention/reconnect consequences explained |
| UX-15 | Use mobile bottom navigation | Exactly four consistent primary destinations, no route dead ends |
| UX-16 | Open/close AI from any screen | Returns to prior context without data mutation |

**Freeze acceptance:** No mockup, prototype, or later implementation is considered aligned if its labels, flows, or state semantics conflict with these contracts—even if the visuals look polished.

---

## 10. Items intentionally left open for the next documents

The following are **not** blockers to freezing the screen structure, but they need separate decisions during feasibility and implementation planning:

- Technology stack, hosting, and authentication provider.
- Which LMS connector can be authorized and successfully demonstrated with legitimate test accounts.
- Detailed source-to-internal data mapping and sync frequency.
- Persistent data model, source retention/deletion policy, and privacy/security implementation.
- Whether course creation/organization is user-managed or entirely derived from connected sources.
- Which forms of resource content (metadata, text, attachments) can be legally and technically retrieved.
- Assistant model/provider, tool interface, optional MCP support, cost ceilings, and available quotas.
- Notification transport (in-app only vs. future email/push), exact urgency threshold, and student-configurable reminders.
- Build milestones, division of work, acceptance ownership, and evaluation timeline.

**Do not backfill these technical decisions from an image.** They require validation and a separate implementation-spec revision.

---

## 11. Change-control policy for the frozen screens

### Changes allowed without reopening IA

- Styling, typography, color, icons, spacing, accessibility polish, microcopy, empty-state wording.
- Changing a **presentation pattern** (drawer ↔ page ↔ sheet) without changing destinations or interaction results.
- Adding a small contextual action that routes to an **existing** screen and obeys the master action contract.
- Better ordering or grouping **within** an existing screen, provided its primary purpose stays intact.

### Changes requiring explicit scope review

- Adding/removing a primary navigation destination or merging two distinct core workflows.
- Adding a professor/admin role, official submissions, grading, messaging, or any direct LMS write behavior.
- Changing the meaning of **Done**, **Submitted**, **Connected**, **Synced**, or **Read**.
- New user data categories or assistant access beyond authorized student records.
- Removing manual-task fallback or silently relying on an unapproved integration.
- Any change that breaks the screen-to-screen journeys or acceptance cases above.

**Review rule:** Log each proposed IA change as **current behavior → proposed behavior → affected screen IDs → effect on navigation/state → reason → team approval**. Until approved, this document remains the governing UX reference.

---

## 12. Final freeze summary (handoff)

**Frozen primary IA:** `Home · My Work · Courses · Updates`.

**Frozen shared utilities:** `AI Assistant · Global Search · Settings & Connections`.

**Frozen supporting surfaces:** `Sign In · Connect Sources · Academic Item Detail · Course Workspace · Add/Edit Personal Task`.

**Frozen main student loop:** `Connect or enter data → Review what needs attention → Open details → Organize personal progress → Open original LMS if needed → Return without losing context`.

**Frozen interaction principle:** *One item, one identity; one action, one consistent result; one clear original source.*

**Next artifacts, only after this document:** screen-reference briefs/images, visual design system, validated technical stack/integration choices, and milestone-based implementation plan.