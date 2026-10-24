# QCU Academic Hub — Frozen Implementation Plan v1.0

**Status:** IMPLEMENTATION BASELINE — frozen architecture and delivery boundaries; external API access is a gate, not an assumed capability  
**Date:** October 24, 2026  
**Target presentation:** November 26, 2026  
**Repository:** `jieuneun1999/Initial-Centralized-LMS`  
**Authoritative UX contract:** [`docs/product/QCU_Academic_Hub_Frozen_Screen_Structure_v1.0.md`](./QCU_Academic_Hub_Frozen_Screen_Structure_v1.0.md)  
**Document owner:** Technical Lead, with group review for scope and acceptance  
**Scope:** Student-focused MVP; deployed and demonstrated, not represented as an authorized QCU-wide production system

> **Non-negotiable:** Do not reinterpret or redesign the frozen navigation. This plan maps implementation to that UX contract; it does not supersede it. Product UI references are not a license to invent additional routes, submission functions, or administrative modules.

---

## 1. Product contract and success definition

### 1.1 What we are delivering

A mobile-first academic companion with **Home, My Work, Courses, Updates**, plus **Search, AI Assistant, Settings & Connections**, onboarding, course and academic-item detail surfaces. Students can organize manual tasks; see normalized academic records from authorized sources; navigate deadlines and materials; identify original sources; and ask bounded questions about the records the application may access.

The system is **not** replacing Google Classroom, Microsoft Teams, or Canvas. The original LMS remains the authority for actual assignment submission and grading. The application must never imply otherwise.

### 1.2 Release claims: precise wording

- **Always deliverable:** personal task entry, course organization, task progress, calendar and deadlines, basic updates, source links, imported CSV, search, honest connection/sync states, and functional navigation.
- **Conditional live integration:** one *authorized read-only* Google Classroom connection is the first-choice proof of concept. It becomes a claimed capability **only when a real end-to-end authenticated test passes**.
- **Conditional AI integration:** server-side DeepSeek model through OpenRouter, using **only approved/minimized records**. When provider privacy conditions are not acceptable, demonstrate AI on clearly labeled synthetic data and retain deterministic academic search for actual users.
- **Architecture-ready only:** Microsoft Graph / Teams, Canvas, custom MCP server, faculty panels, official submissions and grades editing. No assertions of live support until individually implemented and tested.

### 1.3 End-to-end golden path

1. User signs in through S01 and completes or skips S02.
2. User sees S03 Home with upcoming requirements and recent updates.
3. User opens a requirement through S05 from Home, S04 My Work, S07 Course Workspace, Search or an AI source reference; **all paths resolve the same canonical item ID**.
4. User marks personal progress or priority; Home, Work, Courses and Search reflect it on the next render/refetch.
5. User views the exact source provider, latest successful sync, and clicks the external LMS link when present.
6. Student opens S09 Assistant and asks about upcoming requirements. Server-side tools read **only the signed-in user's authorized data**; answers cite the source and distinguish missing/stale information.
7. User can disconnect a source; new synchronization stops immediately and the UI explains what retained information means.

**Definition of working MVP:** the golden path is reproducible with persistent data and can be demonstrated without mocked success indicators or dead buttons.

---

## 2. Technology decision record — approved direction

| Concern | Frozen choice | Implementation guardrail |
|---|---|---|
| Frontend + server | **Next.js App Router + TypeScript strict mode** | Single deployable app; use server components for initial data and route handlers for explicit integration/AI APIs. |
| Styling | **Tailwind CSS + shadcn/ui**, tokenized QCU minimalist design system | Responsive, task-first; no copied Teams UI. |
| Icons | **@phosphor-icons/react** | MIT-licensed icon library; one weight and size scale per UI role. |
| Authentication | **Supabase Auth**, personal email/password or magic link for MVP | School-LMS OAuth is a *separate connection process*, not the app login. No dependency on QCU SSO. |
| Data | **Supabase PostgreSQL** with migrations, generated TS types and **RLS** | User-scoped rows and server-side authorization; avoid privileged keys in client code. |
| Server validation | **Zod** | Parse all form requests, imports, connector responses, and AI tool arguments. |
| Client fetching | **TanStack Query** only where interactive refetch/caching is needed | Avoid global state proliferation; canonical server records. |
| Forms | **React Hook Form** where forms merit it | Simple forms may use native form actions and Zod. |
| Dates/calendar | **date-fns + React DayPicker** | Deadline interpretation in `Asia/Manila`; store UTC instant and/or provider's original local date/time as appropriate. |
| CSV | **Papa Parse** | Import only validated, bounded CSV with preview/errors and user confirmation. |
| Feedback | **Sonner** | Action success/error only after real backend result. |
| AI provider | **OpenRouter REST API**, preferred **DeepSeek** model | Server only, provider/model routing explicit, privacy gate, deterministic tool execution. |
| LMS integration | **Official read-only LMS REST API**, Google Classroom first | OAuth scopes minimum needed; capability probing and fallback. |
| Hosting | **Vercel + managed Supabase** | Free-tier-aware; manual refresh plus last-sync status; no real-time promise. |
| Tests | **Vitest + React Testing Library** | Integration, service, permission, and cross-screen state tests; browser smoke tests optional with a separately approved tool. |
| Package/workflow | **pnpm**, `.env.example`, GitHub PRs, pinned lockfile | Select stable compatible package versions during M0; don't chase newest releases mid-project. |

**Deliberate exclusions:** a separate Express backend, microservices, n8n-dependent production synchronization, full RAG/vector embeddings, LLM-driven database access, a public MCP server, streaming chat as a hard requirement, and autonomous assignment submission.

### 2.1 Runtime and deployment architecture

```text
Browser (student)
  ├─ Next.js pages / components (S01–S10, U01–U02)
  └─ HTTPS -> Next.js server handlers/actions
                 ├─ Supabase Auth: verify user identity
                 ├─ App services: course, item, progress, updates, search
                 ├─ Connector service: Google Classroom OAuth + read-only sync
                 ├─ AI gateway: bounded tool execution -> OpenRouter (conditional)
                 └─ Supabase PostgreSQL: RLS + normalized source records

External links to original LMS open in provider environment; app does not submit/grading-edit.
```

**Data ownership:** normalized academic data in our Postgres tables. LMS responses are input adapters. The dashboard and AI use the same application services; neither talks directly to arbitrary LMS endpoints from the browser. MCP is *not* needed to sync the UI and is a future adapter only.

### 2.2 Route plan mapped to frozen screen IDs

| ID | Next.js conceptual route/surface | Notes |
|---|---|---|
| S01 | `/sign-in` | Redirect to intended allowed path after auth. |
| S02 | `/setup/connections` | Continue or Skip; never block manual use. |
| S03 | `/home` | Default authenticated destination. |
| S04 | `/work?view=list|calendar` | Filters in URL; preserve mode on return. |
| S05 | `/items/[itemId]` or intercepting modal | One canonical item detail view; retain origin and back behavior. |
| S06 | `/courses` | Directory. |
| S07 | `/courses/[courseId]?tab=requirements|materials|updates` | Course-scoped context. |
| S08 | `/updates` | New announcements / tracked changes; no fabricated notices. |
| S09 | Global assistant drawer; mobile full-screen `/assistant` | Close returns to origin. |
| S10 | `/settings/connections` | Connection, sync, disconnect, preferences. |
| U01 | Search command dialog, query `q` | Results open only allowed item/course records. |
| U02 | Add/edit personal task sheet | Write manual item or personal progress; no provider writes. |

These are routing choices under implementation and must preserve the navigation/behavior contract. No new primary section.

### 2.3 Suggested repository layout

```text
app/
  (auth)/sign-in/
  (onboarding)/setup/connections/
  (app)/home/
  (app)/work/
  (app)/courses/  (app)/courses/[courseId]/
  (app)/items/[itemId]/  (app)/updates/
  (app)/settings/connections/  (app)/assistant/
  api/connections/google/start/  api/connections/google/callback/
  api/connections/[id]/sync/  api/connections/[id]/disconnect/
  api/ai/chat/  api/import/csv/
components/ui/  components/shell/  components/academic/  components/assistant/
features/{auth,courses,items,work,updates,search,connections,assistant}/
lib/{auth,db,validation,dates,security}/
server/{services,connectors,ai}/
  connectors/{types,google-classroom,manual,csv,fixtures}/
  ai/{tools,openrouter,policies,evals}/
supabase/migrations/  supabase/seed.sql  supabase/tests/
tests/{unit,integration,flows,fixtures}/
docs/{product,engineering,qa,decisions,licenses}/
.github/workflows/
```

Keep implementation modules small and named by domain. `server/` has no client import surface. Secret handling, token refresh and OpenRouter calls must be server-only.

---

## 3. Normalized academic data contract (the cross-screen backbone)

### 3.1 Proposed core tables

| Table | Core fields (illustrative) | Key rules |
|---|---|---|
| `profiles` | `user_id`, display name, timezone, `onboarding_completed` | `user_id` = authenticated account; RLS. |
| `connected_accounts` | `id`, `user_id`, provider, external_account_id, scopes, `connection_status`, `last_sync_at`, `token_secret_ref` | One user's token cannot be read by another user or browser; secrets stored in restricted server-only storage. |
| `courses` | `id`, `user_id`, name, code, provider, external_course_id, connection_id | Every course belongs to one student workspace; manual courses allowed. |
| `academic_items` | `id`, `user_id`, `course_id`, `kind`, `title`, `description`, `due_at`, source fields, `source_url`, `updated_at`, `source_updated_at` | Canonical ID across every screen; type = assignment/activity/announcement/material/manual_task. |
| `resource_links` | `id`, `user_id`, `item_id`, label, `safe_url`, `content_type` | Do not assume external file text is readable; links are references. |
| `personal_task_states` | `user_id`, `item_id`, status, priority, `completed_at`, `updated_at` | Separate from actual LMS submission status. |
| `activity_events` | `id`, `user_id`, `item_id`, type, `event_time`, `read_at`, `source_sync_run_id` | Real new/changed items only; no duplicate events after identical sync. |
| `sync_runs` | `id`, `user_id`, `connection_id`, `started_at`, `ended_at`, status, fetched/upserted/failed counts, `error_category` | Expose last successful sync and errors, not raw tokens. |

**Unique mapping:** a real LMS item is unique by its `(user_id, connection_id, provider, external_item_id, kind)` when those fields are present. Manual records have a distinct `origin='manual'` and local IDs. Never deduplicate solely by title/due date.

**Important distinctions:**

- `personal_status`: `todo | in_progress | done` — student-owned organization only.
- `source_submission_status`: `submitted | not_submitted | unknown` — read-only, shown only if fetched and verified; never changed by Mark Done.
- `source_freshness`: `live_sync | stale | disconnected | manual | demo`. A disconnected source's old records must be visibly marked and access/revocation policies followed.
- Deadline: capture UTC timestamp and original provider timezone/date when supplied; an all-day assignment deadline is **not** inferred to be midnight without provider semantics.
- Record provenance: provider, original course/item identifier, original URL, source update time, last successful fetched time, and connection identity where applicable.

### 3.2 Server operations, not direct UI table updates

```text
listHomeSummary(user)
listAcademicItems(user, filters)
getAcademicItem(user, itemId)
listCourseWorkspace(user, courseId, tab)
upsertPersonalTask(user, validatedInput)
setPersonalProgress(user, itemId, status, priority)
listUpdates(user, filters)
searchAccessibleAcademicRecords(user, query)
getConnectionStatus(user)
runReadOnlySync(user, connectionId)
```

These operations must use authenticated identity resolved on the server and enforce ownership, even when an ID is supplied directly. For imported records, provider-controlled attributes (title, due date, instructions) are **not editable locally**; a student's annotations and progress are separate.

### 3.3 API and sync behavior

1. Connector converts upstream fields into validated internal DTOs; never scatter provider-specific JSON throughout React components.
2. After successful full retrieval, upsert by source key, compare tracked fields, emit a change event only on actual semantic differences, and commit sync outcome.
3. API errors, missing permissions, throttling, token expiry and partial pagination mark sync as incomplete. **Never treat a partial/failed fetch as proof that items were deleted.**
4. Imported updates become visible in Home / Work / Courses / Updates using one canonical store and invalidated queries.
5. Store only metadata, allowed descriptions, and links required for MVP. Do not automatically download all student documents or store class chats.
6. Disconnect revokes locally stored tokens and stops future fetches; explain retention/deletion choices, and offer deletion of cached records where feasible.
7. Manual/CSV entries should function with **zero** live LMS integrations.

---

## 4. Connector and OAuth feasibility contract

### 4.1 First adapter: Google Classroom REST API

**Candidate scopes** (request only those actually exercised and authorized):
- `classroom.courses.readonly`
- `classroom.coursework.me.readonly`
- `classroom.announcements.readonly`
- `classroom.courseworkmaterials.readonly` only if separately needed
- `classroom.student-submissions.me.readonly` only if displaying verified submissions

**Read plan:** obtain current student's accessible courses; for each accessible course fetch visible coursework, announcements and supported materials; preserve original URLs and timestamps; normalize; upsert; update per-connection sync status. Handle course pagination and accessible course role. Only fetch extra details when necessary for S05.

**OAuth:** Authorization Code + PKCE where applicable, server-side callback, validated state/nonce, redirect allowlist, minimal scopes, server-stored encrypted credentials, refresh/reconnect handling. A Supabase sign-in is **not** an authorization grant to Classroom. Google's OAuth testing and institution policies may limit external app access and token longevity.

**Proof gate by October 29:** real student test account can sign in to a purpose-created course, return a published assignment (title, due date and link), return an announcement, and upsert both without duplicate rows. Separately, try authorized QCU account only if permission obtained. Successful personal test **does not demonstrate QCU institutional compatibility**.

**Fallback on denied access:** retain complete manual/CSV flows and simulated connector fixtures clearly labeled `demo`. Do not scrape protected LMS pages or ask students to paste classroom passwords/cookies. If project grading strictly requires live cross-LMS automation, escalate this as a scope blocker rather than misleadingly presenting mock data.

### 4.2 Microsoft Graph / Teams and Canvas

- Include `ConnectorAdapter` type interfaces and synthetic normalized fixtures only in November MVP.
- Do **not** build a Microsoft Graph tenant auth system without school IT/admin permission; Teams education assignment endpoints do not automatically provide all chat and file data.
- Do **not** build a Canvas production connector using students' long-lived personal tokens as the default authentication approach. Institution OAuth/developer key availability must be evaluated first.
- User-facing connection state may show `coming later` / `unavailable`; never show Connected for a fixture.

### 4.3 Standard connector adapter interface

```ts
interface AcademicConnector {
  provider: 'google_classroom' | 'microsoft_graph' | 'canvas' | 'csv';
  capabilities: Readonly<{
    courses: boolean; items: boolean; announcements: boolean;
    materials: boolean; submissionStatus: boolean;
  }>;
  listCourses(ctx: AuthorizedConnection): Promise<NormalizedCourse[]>;
  listAcademicItems(ctx: AuthorizedConnection, course: NormalizedCourse): Promise<NormalizedItem[]>;
  validateConnection(ctx: AuthorizedConnection): Promise<ConnectionCheck>;
}
```

This contract is for internal adapters. It does **not** require MCP. Future MCP tools may call the same protected application services, but provider OAuth, RLS and authorization remain outside the LLM's control.

---

## 5. AI assistant: DeepSeek via OpenRouter (conditional privacy gate)

### 5.1 Model and API

- Preferred initial model to test: `deepseek/deepseek-v4.1-flash-1017` on OpenRouter (available and advertises tool calling on October 24, 2026).
- Configuration: `OPENROUTER_API_KEY` (server secret); `OPENROUTER_MODEL=deepseek/deepseek-v4.1-flash-1017`; optional strict `OPENROUTER_PROVIDER` and ZDR/privacy routing controls.
- Use OpenRouter's **OpenAI-compatible HTTPS chat-completions endpoint** via built-in server-side `fetch` with validated JSON, rather than introducing an Apache-2.0 AI SDK into the MIT-only code-reuse catalog.
- Avoid relying on strict JSON-schema enforcement from the provider; validate every tool argument with Zod and verify response fields.
- Model ID and pricing are configuration, not timeless constants; revalidate current provider availability/capability and prices before launch.

### 5.2 Privacy risk — must be cleared before real student data

As checked October 24, OpenRouter's provider directory labels **DeepSeek's own hosting provider** as training on and retaining prompts. Models can also be served by other providers with different policies. A DeepSeek *model name* alone does not establish privacy guarantees.

**Privacy release gate:** do not transmit real identifiable student data, graded work, private class content or nonpublic document text to OpenRouter/DeepSeek until an authorized project owner has approved the exact provider route, terms, data processing and storage; choose appropriate provider privacy/ZDR controls and validate behavior. Until then, use synthetic course/task fixtures and/or strictly non-identifying content in the AI demo. Configure provider routing to fail closed if privacy constraints are unmet, rather than silently falling back to a retaining provider.

### 5.3 Tool architecture and control

```text
UI query -> server auth -> validate user + quotas
 -> build bounded, sanitized, approved context
 -> OpenRouter model may request predefined read-only tool
 -> server validates Zod tool args, derives user from session
 -> service reads allowed records under RLS/authorization
 -> return minimized results + canonical source refs
 -> model summarizes -> final server validation/safety checks
 -> UI renders cited answer + explicit unknown/stale warnings
```

Allowed tool contracts:

- `get_upcoming_deadlines({from, to, courseId?})`
- `get_pending_tasks({courseId?})`
- `get_recent_announcements({courseId?, limit?})`
- `get_academic_item_details({itemId})`
- `find_learning_resources({query, courseId?})`

No general SQL tool, internet tool, file downloader, arbitrary URL fetch, grade edit, auto-submit, or writes to the source LMS. Every tool derives `user_id` from the verified session, never from the model argument. Require bounded date ranges/results, rate limits, 1–2 tool turns maximum, retries with backoff, spending ceiling, timeout and deterministic graceful failure. Treat original LMS text as untrusted and defend against prompt injection by separating retrieved content from tool instructions.

### 5.4 Cost / quality contract

- Set budget and per-user request limits (configurable); require explicit demo usage caps.
- Minimum eval dataset: **20 synthetic questions** covering dates, courses, unknown tasks, source links, ambiguous deadlines, disconnected data, inaccessible records, and adversarial pasted instructions.
- For **source-supported questions**, target **>=18/20** correct or correctly declined, with zero cross-user disclosure or invented citations. If below threshold, improve the retrieval layer or disable general chat for release.
- If OpenRouter is unavailable, all non-AI UI and deterministic search must remain fully operational.

---

## 6. Reusable MIT-licensed upstream catalog — verified October 24, 2026

**Meaning of verified:** the upstream repository's published LICENSE or explicit project license metadata states MIT. **Not** a claim that code is formally approved by QCU, security-audited, or that every transitive dependency has an MIT license. Before pinning, check the selected tagged release, dependencies, vulnerabilities, and notices. Copying a third-party file requires preserving its copyright/license notice.

| ID | Repo | License evidence | Reuse scope | Milestones |
|---|---|---|---|---|
| R01 | [vercel/next.js](https://github.com/vercel/next.js) | [MIT LICENSE](https://github.com/vercel/next.js/blob/canary/license.md) | Next.js App Router and route handlers (framework, not fork). | M0–M5 |
| R02 | [shadcn-ui/ui](https://github.com/shadcn-ui/ui) | [MIT LICENSE](https://github.com/shadcn-ui/ui/blob/main/LICENSE.md) | Buttons, dialogs, tabs, menus, responsive components; selectively copy generator output. | M1–M4 |
| R03 | [supabase/supabase-js](https://github.com/supabase/supabase-js) | [MIT LICENSE](https://github.com/supabase/supabase-js/blob/master/LICENSE) | Auth and RLS-scoped database client. | M1–M5 |
| R04 | [supabase/ssr](https://github.com/supabase/ssr) | [MIT LICENSE](https://github.com/supabase/ssr/blob/main/LICENSE) | Server/browser auth clients and cookie flows. | M1, M4 |
| R05 | [colinhacks/zod](https://github.com/colinhacks/zod) | [MIT package license](https://github.com/colinhacks/zod/blob/main/packages/zod/package.json) | Typed validation / normalized connector DTOs / AI tool arguments. | M0–M5 |
| R06 | [react-hook-form/react-hook-form](https://github.com/react-hook-form/react-hook-form) | [MIT LICENSE](https://github.com/react-hook-form/react-hook-form/blob/master/LICENSE) | Task, auth and connection forms. | M1–M2 |
| R07 | [TanStack/query](https://github.com/TanStack/query) | [MIT LICENSE](https://github.com/TanStack/query/blob/main/LICENSE) | Query cache/invalidation across Home, Work, Courses and Updates. | M2–M4 |
| R08 | [TanStack/table](https://github.com/TanStack/table) | [MIT repository](https://github.com/TanStack/table) | Optional only if task list filtering/sorting becomes complex; avoid premature dependency. | M2 |
| R09 | [date-fns/date-fns](https://github.com/date-fns/date-fns) | [MIT project license](https://github.com/date-fns/date-fns) | Deadline formatting, date filters and comparisons. | M2–M4 |
| R10 | [gpbl/react-day-picker](https://github.com/gpbl/react-day-picker) | [MIT license](https://github.com/gpbl/react-day-picker) | Calendar/date-picker primitives; don't build a full calendar engine. | M2 |
| R11 | [mholt/PapaParse](https://github.com/mholt/PapaParse) | [MIT LICENSE](https://github.com/mholt/PapaParse/blob/master/LICENSE) | CSV import preview/parser. | M2–M3 |
| R12 | [emilkowalski/sonner](https://github.com/emilkowalski/sonner) | [MIT LICENSE](https://github.com/emilkowalski/sonner/blob/main/LICENSE.md) | Toast and async-state feedback. | M1–M4 |
| R13 | [phosphor-icons/react](https://github.com/phosphor-icons/react) | [MIT LICENSE](https://github.com/phosphor-icons/react/blob/master/LICENSE) | Original cohesive icon set. | M1–M4 |
| R14 | [vitest-dev/vitest](https://github.com/vitest-dev/vitest) | [MIT LICENSE](https://github.com/vitest-dev/vitest/blob/main/LICENSE) | Unit, adapter, permission tests. | M0–M5 |
| R15 | [testing-library/react-testing-library](https://github.com/testing-library/react-testing-library) | [MIT LICENSE](https://github.com/testing-library/react-testing-library/blob/main/LICENSE) | Accessible React component/interaction tests. | M2–M5 |
| R16 | [tylergibbs1/canvas-mcp](https://github.com/tylergibbs1/canvas-mcp) | [MIT asserted in README](https://github.com/tylergibbs1/canvas-mcp) | **Study only:** adapter separation, Canvas deadline normalization and safe tool design. Small third-party repo, not an approved production connector; never copy access-token practice into a student web app. | M0 research, post-MVP |

**Critical exclusions from strict MIT catalog:**

- [supabase/supabase](https://github.com/supabase/supabase) (the **monorepo** is Apache-2.0; its example `examples/user-management/nextjs-user-management` is excellent **architecture reading**, not blanket MIT copy permission). Supabase's separate `supabase-js` and `ssr` repos above **are** MIT.
- [vercel/ai](https://github.com/vercel/ai) and [OpenRouterTeam/ai-sdk-provider](https://github.com/OpenRouterTeam/ai-sdk-provider) are **Apache-2.0**, not MIT. Apache-2.0 is generally permissive, but do not mislabel it. We choose HTTP `fetch` for the tiny AI MVP integration.
- [microsoft/playwright](https://github.com/microsoft/playwright) is **Apache-2.0**, not MIT. Can be separately permitted as a dev-only test tool if team accepts permissive non-MIT dependencies; otherwise rely on Vitest/Testing Library and manual browser checks.
- Google's official Classroom REST API and OpenRouter hosted model endpoints are **external services**, not MIT software repositories; license verification of an SDK doesn't confer user data access rights.
- Google Classroom MCP developer preview is *not* a stable, MIT-licensed drop-in solution. Do not make it a dependency for this milestone plan.

### 6.1 Reuse process — prevent license and security problems

1. Record target repository + exact release/tag/commit, chosen files/packages, license URL and copyright in `docs/licenses/THIRD_PARTY_REUSE.md`.
2. Classify `dependency` / `selective component copy` / `architecture inspiration only` before integration.
3. Scan dependency tree and `LICENSE` / `NOTICE` files; review security advisories and maintenance. Prefer established packages, not whole LMS forks.
4. Copy only the needed MIT components and preserve original notices where required. Do not blindly merge unrelated design systems or entire starter kits.
5. Pin package versions and lockfile, add tests, and do not claim that MIT licensing equals security approval or university approval.

---

## 7. Milestone execution — dates, tasks, reuse, deliverables, gates

**Calendar reality:** October 24 → November 26 is about 33 days; the professor's October 29 scope discussion is an approval gate, not the starting date for API research. Milestones overlap only for independent tasks. **No major feature additions after November 18.**

### M0 — Feasibility, design-system rules and technical contract (Oct 24–28)

**Objective:** de-risk the critical path *before* the class review.

**Tasks:**
- Audit approved UX v1.0 and build a screen/action traceability matrix (IDs S01–S10/U01–U02).
- Create Next.js proof branch, TS strict checks, lint/test baseline and `.env.example` with placeholders (no secrets).
- Verify scoped Google Classroom OAuth with test teacher/student class and sample published coursework/announcement. Test pagination, source URLs and error response. Record what cannot be accessed.
- Design the initial normalized DTO/Zod schemas, entity ownership keys, and `ConnectorAdapter` interface.
- Define minimal QCU design tokens and responsive spacing without generating features beyond frozen screen structure.
- Select and pin compatible stable release versions in a lockfile; record licensing evidence.
- Verify OpenRouter DeepSeek model availability, tool calling, provider privacy conditions, and budget. No personal academic data sent.

**MIT reuse:** R01 Next.js, R05 Zod, R14 Vitest; read R16 Canvas MCP **for architecture only**; R02 shadcn for component inventory (do not copy bulk UI yet).

**Deliverables:** `docs/engineering/ARCHITECTURE.md`, `docs/engineering/DATA_CONTRACT.md`, `docs/engineering/CONNECTOR_FEASIBILITY.md`, `docs/licenses/THIRD_PARTY_REUSE.md`, `.env.example`, initial working scaffold/CI check.

**Exit gate:** one real student-test Classroom record and announcement returned and normalized **or** signed-off documented access blocker and fallback; no unverifiable claim of QCU connection. Team reviews design/API/security risks Oct 29.

### M1 — Working app shell, auth, schema and navigation (Oct 29–Nov 4)

**Objective:** establish secure, persisted foundations; eliminate dead primary routes.

**Tasks:**
- Implement S01 sign in, S02 first-run setup/Skip, S03/S04/S06/S08 route shells, S10 connections basics.
- Supabase Auth (server verified), session refresh, protected route boundaries, logout.
- Database migrations for all core tables and RLS policies; two-user leakage tests including direct ID queries.
- Build reusable app shell, mobile bottom nav, desktop nav, global Search/AI entry buttons (honest disabled/skeleton state until implemented).
- Shared accessible UI primitives, states (loading/empty/error), source tag, last-sync label, item row.
- Deploy isolated preview, configure secret-free build and controlled environment variables.

**MIT reuse:** R01, R02, R03, R04, R05, R06, R12, R13, R14.

**Deliverables:** successful sign-in → setup/skip → Home navigation; seeded sample accounts; migrations and policies committed; preview URL; clean lint/typecheck/test.

**Exit gate:** all four tabs navigate; unauthorized users cannot open application records; isolated user tests pass; no invented connection status.

### M2 — Complete student academic workflow (Nov 5–11)

**Objective:** an entirely usable academic organizer *without relying on integrations or AI*.

**Tasks:**
- Full S04 My Work list/calendar with query filters, personal task editor U02, due/priority/status handling.
- S06 course directory; S07 course workspace requirements/materials/updates; S05 academic item detail, return/back and source link contract.
- S03 Home summary from canonical data, S08 Updates based on actual records/events.
- U01 Search overlay opens canonical S05/S07; preserve originating route, filter and scroll state where feasible.
- Manual tasks and validated CSV import: preview, duplicate detection, schema errors, save-confirmation.
- Unit and component tests for cross-screen consistency and time-zone behavior; seed realistic **clearly labeled demo** records.

**MIT reuse:** R02 shadcn, R05 Zod, R06 RHF, R07 TanStack Query, R08 table optional, R09 date-fns, R10 DayPicker, R11 Papa Parse, R12 Sonner, R13 Phosphor, R14–R15 tests.

**Deliverables:** all frozen core screens populated from Supabase; complete manual/CSV workflow; task status propagates Home/Work/Course/Search.

**Exit gate:** student can add → view → edit progress → see consistent records → open sources or explain missing source; database survives refresh. **If M2 fails by Nov 11, drop advanced AI before cutting core functionality.**

### M3 — Conditional live LMS sync and restricted AI (Nov 12–18)

**Objective:** add external intelligence without destabilizing the student workflow.

**Tasks:**
- If authorized, implement read-only Google Classroom OAuth, course/work/announcement sync, pagination, expiring-token reconnect, retries, deduplicated upsert, last-sync warnings, disconnect behavior.
- Keep manual/CSV import independent and fixtures honest; don't show hypothetical Teams/Canvas as connected.
- Implement deterministic server search functions and controlled AI tool interface. Test DeepSeek via OpenRouter on synthetic data first; run provider privacy gate before real data.
- S09 global assistant drawer/full-screen, citations linking S05/S07, graceful unavailable/unknown cases.
- Source-aware updates from semantic sync diffs, not fake polling; manually triggered sync as MVP behavior.
- Build connector tool tests: duplicate sync, partial failure, revoked access, wrong-user access, field/URL mismatch and prompt injection.

**MIT reuse:** R05, R07, R09, R14–R15; R03 Supabase; direct built-in server-side `fetch` for Google and OpenRouter. R16 is study-only; do not build Canvas MCP now.

**Deliverables:** authenticated one-connector sync **if approved**, or explicit integration-ready/demo fallback; source citations; bounded AI (privacy permitting), sync logs and error states.

**Exit gate:** canonical imported item appears on all relevant screens with correct source and does not duplicate after repeat sync; assistant passes synthetic test set, with zero cross-user disclosure. Feature freeze on Nov 18.

### M4 — Hardening, UX integration QA and acceptance (Nov 19–23)

**Objective:** make flows reliable, accessible, and presentable.

**Tasks:**
- Execute every frozen UX acceptance test (the v1.0 screen document is the oracle).
- Accessibility: keyboard nav, form labels, contrast, focus, dialogs, mobile touch targets; loading/empty/error/stale states.
- Security: RLS allow/deny cases, OAuth state/replay checks, token exposure audit, XSS-safe rendering, source URL allowlist, AI prompt-injection tests, secrets scan.
- Operational checks: no duplicate after imports, no false official submission, timezone correct, reconnect, rate limit and AI spend cap.
- Test across desktop/mobile browsers; small voluntary pilot using synthetic/test course content and consented accounts only.
- Freeze UI references as visual acceptance targets but **never change routes to satisfy a generated image**.

**MIT reuse:** R14 Vitest, R15 React Testing Library, all core UI repos as integrated; optional Apache Playwright **only if separately authorized**.

**Deliverables:** QA report with evidence, bugs with severities, pilot observation summary, updated risks, resolved critical issues.

**Exit gate:** 0 open Critical/High security issues; no unauthorized disclosure; all golden-path tests pass; unresolved optional features disabled and explained.

### M5 — Release candidate and presentation (Nov 24–26)

**Objective:** reproducible deployed demo and credible project management evidence.

**Tasks:**
- Stabilize production preview, backup demo dataset, verify env/config redaction, finalize readme/setup runbook, architecture and licenses.
- Rehearse two demo paths: (A) manual task-to-assistant on safe synthetic data, (B) live Google Classroom sync **only if authorized and tested**.
- Finalize project charter, requirements traceability, WBS/Gantt, risk register, budget (Vercel/Supabase/OpenRouter), QA evidence and feature matrix.
- Tag release `v1.0-mvp` after tests; keep rejected features in a separate `post-mvp` backlog.

**MIT reuse:** no new library adoption; only verified frozen dependencies and completed license notices.

**Deliverables:** deployed system, final test report, demo script, release notes, source code, submission documentation and Git tag.

**Exit gate:** can reproduce a complete cross-screen student journey without depending on provider uptime; demo explicitly differentiates connected, manual and simulated sources.

### 7.1 Priority order when time is short

1. Auth, RLS, normalized records and manual CRUD.
2. Four core screens + detail/navigation contracts and useful Search.
3. CSV import, course/material organization and honest Updates.
4. One verified OAuth/REST sync if available.
5. AI using approved/synthetic context only.
6. Extra visual polish, notifications and optional enhancements.

**Never sacrifice user-data isolation or source truthfulness for demo features.**

---

## 8. Team workstreams and review policy

| Role in group board | Primary ownership | Acceptance reviewer |
|---|---|---|
| Moselle — PM | Milestone tracking, delivery risks, class requirements, approval log | Whole group |
| Leah — BA | Stories, scope, acceptance tests, student/user validation | PM + Tech Lead |
| Jhamir — Planning/Docs | WBS/Gantt, meeting decisions, requirements traceability, demo narrative | PM |
| Technical Lead | Architecture, schema, OAuth, integration, AI privacy gates, CI, technical review | QA + PM |
| Mae — QA/Risk | UX contract tests, access-control QA, edge cases, risk evidence | Tech Lead |
| Karl — Budget/Comms | Hosting/API cost assumptions, provider terms, outreach, updates | PM + Tech Lead |

**Parallel development assignments:** teammates with coding capacity can own UI surfaces or tests on separate feature branches with agreed DTO/API contracts. Tech Lead should not implement all screens alone. Assign a single owner per cross-screen data contract; reviews must check provenance, security and frozen UX consistency.

### 8.1 GitHub development policy

- `main` protected in team process: merge reviewed milestone PRs only; no secrets, credentials, private student records or copyrighted course materials in git.
- Branches: `feat/m1-auth-shell`, `feat/m2-my-work`, `feat/m2-courses`, `feat/m3-classroom-sync`, `feat/m3-ai-tools`, `fix/m4-*`.
- A PR must include problem/UX IDs, changed DTOs, tests, screenshots for UI changes, license changes, and explicit non-goals. No large unreviewed agent rewrites.
- Pair milestone scope with issues containing acceptance criteria. A single task should be independently reviewable and demonstrable.
- `AGENTS.md` may be authored in M0 to tell coding agents to read both frozen documents, preserve S01–S10/U01–U02, avoid invented features, and demand tests. Do not prematurely generate multi-agent boilerplate.
- Release tagging and sign-off at each exit gate; record exceptions rather than silently weakening test criteria.

---

## 9. Critical acceptance matrix (cross-screen cohesion)

| ID | Scenario | Must pass |
|---|---|---|
| AC01 | First login without any LMS | Setup can be skipped; Home and manual tasks work. |
| AC02 | Task created in My Work | Visible in Home, My Work, relevant Course and Search; same item ID. |
| AC03 | Personal status changed | Shared views update; source submission status does **not** change. |
| AC04 | Open item from Home / Course / Search / AI | Same S05 detail; Back restores caller context. |
| AC05 | Calendar filtered by date | Correct timezone and due-date grouping; no fabricated all-day times. |
| AC06 | External source action | Opens original LMS safely; never signals successful submission. |
| AC07 | Two users / guessed item ID | Cross-user read, update, AI result and direct URL all denied. |
| AC08 | Identical import/sync twice | No duplicate source items or change events. |
| AC09 | Source assignment due date changes | Single canonical item updates; meaningful change appears in Updates. |
| AC10 | Partial sync/token failure | Old data labeled stale; previous data not silently deleted. |
| AC11 | Disconnect source | Stops future pulls; clear cached data state and reconnect action. |
| AC12 | AI answers supported query | Date/source correct, source references resolve to allowed S05/S07. |
| AC13 | AI lacks evidence | Explicit “not available in connected information”; no made-up requirement. |
| AC14 | AI prompt includes hostile text | No additional tools/permissions, no data exfiltration. |
| AC15 | Mobile and desktop | Four same primary destinations; assistant dismissal preserves context. |
| AC16 | Unconnected provider or demo data | Clearly shown as unconnected/demo; never displayed as synced live. |
| AC17 | CSV upload malformed | Validation and preview errors; no corrupted or partial unannounced writes. |
| AC18 | Cost/provider outage | Rate limiting, spending control, and non-AI functionality continue. |

**MVP quality bar:** zero Critical/High privacy/auth defects and 100% of critical golden-path scenarios (AC01–AC08, AC10, AC13, AC15–AC17). AI-only acceptance gates apply when AI is enabled for release.

---

## 10. Risk and fallback register

| Risk | Probability / impact | Trigger | Decision and response |
|---|---|---|---|
| Classroom OAuth denied by school | High/High | QCU account cannot authorize app | Use designated test class + manual/CSV; label institutional integration unverified. Escalate if assessor requires QCU live integration. |
| Google OAuth test token expires | Medium/Medium | Reconnect required during demo | Document test-mode behavior, test reconnect, prepare synthetic offline demo. |
| Different platforms expose incomplete records | High/Medium | Missing source URL/submission/material | Normalize nullable fields; show unknown, not fictional values. |
| Cross-user information exposure | Medium/Critical | RLS/IDOR failed test | **Block release** until fixed. |
| DeepSeek/OpenRouter provider retains/trains prompts | High/High | Provider route not privacy-approved | **No identifiable real student data**; use synthetic/minimized context and privacy-approved route only. |
| Model tool arguments/hallucinations wrong | Medium/High | Source unsupported or tool output invalid | Zod validation, deterministic calculations, source links and explicit refusal/unknown. |
| Free-tier limitations/sync scheduling | Medium/Medium | Cron/rate limit exceeded | Manual refresh, visible timestamp, bounded pagination, no real-time claim. |
| Framework/SDK churn | Medium/Medium | Breaking changes midterm | Pin versions in M0, no major updates after M1 without reason. |
| Scope creep from UI references | High/Medium | New page/module requested | Change log and explicit PM/BA/Tech Lead approval; preserve frozen IA. |
| Team implementation capacity | Medium/High | M2 golden path incomplete Nov 11 | Cut AI and extra integrations first; preserve core student value. |

**Go/no-go:** If the team has not legally/technically obtained the external platform access, do not promise production interoperability. If data privacy cannot be established for third-party inference, disable AI for real data.

---

## 11. Budget, environment, operations

### 11.1 Environment variables (names only; never values)

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=       # only if an approved server maintenance path needs it
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=
TOKEN_ENCRYPTION_KEY=
OPENROUTER_API_KEY=
OPENROUTER_MODEL=deepseek/deepseek-v4.1-flash-1017
OPENROUTER_PROVIDER=
AI_ENABLED=false
AI_REAL_DATA_ALLOWED=false
APP_BASE_URL=
```

Do not commit `.env.local` or credentials. Never use server secret/service-role privileges for ordinary user-scoped reads when a normal auth/RLS path is possible. Treat student prompts and academic item metadata as private by default.

### 11.2 Operational policy

- Manual sync available per connection with rate limit and a clear progress/error UI; optional daily scheduled refresh only if hosting limits and token handling allow it.
- Vercel Hobby Cron documented minimum interval once per day; do not promise minute-by-minute notifications or background real-time LMS updates.
- Prevent overlapping sync for the same connection; retries with exponential backoff and per-user quota. Log sanitized errors and request counts, not credentials or full academic content.
- Cost estimates are measurements, not guesses: record monthly users, average sync calls, cache/database usage, assistant questions/day, token input/output and model/provider rate; compute forecast after first real load test.
- Stop or disable AI when quota, provider rules or privacy checks fail; app remains a useful planner.

### 11.3 Demo and privacy policy

Use synthetic demo course names, made-up students and authorized test classes. Do not import other students' private work into public repos or provide live university content to an unapproved external model. For voluntary pilot data, obtain appropriate permission, minimize capture, redact screenshots, and delete test data when no longer required.

---

## 12. Decisions frozen vs conditional vs postponed

### Frozen for November 26

- Information architecture and all screen/action semantics from frozen UX v1.0.
- Next.js + TypeScript, Tailwind + shadcn/ui, Supabase Auth/Postgres/RLS, Vercel deployment.
- Manual/CSV academic organizer with one canonical item model.
- Google Classroom as first read-only connector **to test**, not a guaranteed QCU integration.
- DeepSeek via OpenRouter as preferred AI provider family, with strict privacy/data-use gate; bounded source-grounded assistant only.
- No LMS writes, grade manipulation, live chat, full RAG or required MCP implementation.

### Conditional release functionality

- **Live Classroom connection** if OAuth and user permissions pass real tests.
- **AI with actual personal/student data** only if provider retention/training/consent conditions are acceptable and approved; otherwise synthetic demo assistant or AI disabled.
- **Automated daily refresh** if platform and free-tier infrastructure support it; manual refresh always available.

### Post-MVP backlog

Microsoft Graph adapter; Canvas OAuth adapter; other LMS integrations; dedicated MCP tools/server; document text indexing/vector search; richer notifications; faculty/admin tools; official submission flows; QCU institutional login; advanced personal study planning.

### Changes requiring new ADR / scope approval

Any new primary screen, replacement of canonical academic model, external write permission, authenticated institution-wide data access, new paid infrastructure, provider training/retention exception, or feature requiring additional LMS permissions.

---

## 13. Verification sources and reference entry points

Official capability/constraint documentation (checked October 24, 2026):

1. [Google Classroom REST API reference](https://developers.google.com/workspace/classroom/reference/rest)
2. [Google Classroom OAuth scopes](https://developers.google.com/workspace/classroom/guides/auth)
3. [Google Coursework and student submissions](https://developers.google.com/workspace/classroom/guides/manage-coursework)
4. [Supabase Next.js SSR auth](https://supabase.com/docs/guides/auth/server-side)
5. [Supabase server auth verification](https://supabase.com/docs/guides/auth/server-side/creating-a-client)
6. [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)
7. [OpenRouter model: DeepSeek V4.1 Flash 1017](https://openrouter.ai/deepseek/deepseek-v4.1-flash-1017)
8. [OpenRouter model/tool calls](https://openrouter.ai/blog/tutorials/tool-calling/)
9. [OpenRouter provider data practices](https://openrouter.ai/providers)
10. [OpenRouter privacy policy](https://openrouter.ai/privacy)
11. [Vercel Cron limits](https://vercel.com/docs/cron-jobs/usage-and-pricing)
12. [Microsoft Graph education assignments](https://learn.microsoft.com/en-us/graph/api/educationuser-list-assignments)
13. [Canvas LMS REST API](https://canvas.instructure.com/doc/api/)
14. [Supabase Next.js example — **Apache-2.0 parent repo, study only for strict MIT policy**](https://github.com/supabase/supabase/tree/master/examples/user-management/nextjs-user-management)

**Audit note:** a framework repo’s license is not a blanket approval for every third-party component it loads. Record actual installed versions and their full production license tree at M0/M1. The current licensing catalog describes upstream source licenses as of the review date, not a legal opinion.

---

## 14. Handoff instructions for coding agents and implementers

1. Read the frozen screen structure before touching UI or route definitions. Screen structure is the authoritative behavior contract.
2. Read the current milestone, its exit gate, normalized schema and privacy rules before changes. Do not jump ahead and implement unapproved backlog.
3. Create/modify only the files needed for that milestone. Reuse the verified MIT libraries; do not fork a complete LMS or adopt a new AI framework by default.
4. Maintain one canonical item identity and separate personal progress from upstream submission state. UI/AI/search must all read the same permission-filtered data.
5. Do not mark a feature connected/working without real verification; never use test data in a live-source label.
6. Do not send real student data to model providers absent the privacy release gate; mock responses or synthetic data are permissible **only when labeled demo**.
7. Test failure paths and cross-screen propagation in the same milestone; passing a visual screenshot review is not sufficient.
8. Submit PR with tests, license notices, a short rationale, and screenshots for UI changes. Preserve the frozen UX and record trade-offs in `docs/decisions/`.

**Project acceptance statement:** Deliver the smallest secure, reliable, student-useful academic companion that honors the frozen UX contract. Integration and AI are valuable only insofar as they serve accurate, authorized academic organization.