# Kyu Lecture Companion — simulated shared-transcript pilot v0.1

**Date:** November 10, 2026
**Status:** PROPOSED / DOCUMENTATION ONLY (no code or infrastructure changes)
**Schedule:** Optional research after core M1–M5; not a November 26 release gate.
**Scope:** One synthetic lecture publisher → one authentic private Supabase Realtime transcript feed → multiple authorized student Kyu viewers → one clearly simulated shared summary.

## Why this architecture

School-wide *per-student* paid audio transcription multiplies costs. The long-term hypothesis is **one authorized audio/transcript source per class meeting**, processed only once and distributed to permitted participants. The first demo deliberately **simulates the incoming transcript**; it is a proof of real authenticated message distribution, course membership, playback and note UX, **not speech-to-text**.

Google Meet remains in a separate, official browser tab. Kyu's authenticated Lecture Companion is in another Kyu tab or companion window. Google Meet cannot simply be embedded as a supported full video player in Kyu, and Classroom access does not confer live meeting audio/captions. The professor must supply or approve a legitimate Meet URL. No Meet API or Meet audio is touched in this pilot.

## Demo student journey

1. A permitted demonstrator uses a scripted, fictional lecture session linked to a **demo course**, with a visible **Simulated transcript** banner.
2. A session controller starts broadcasting prewritten Taglish lecture segments every 15–30 seconds. Only one server-authorized writer may publish; students cannot inject text. No actual speaker identity or real meeting audio is claimed.
3. Several separately signed-in students open Kyu's Lecture Companion and receive the same timestamped, numbered segments over Supabase Realtime. Their tab displays text progressing in near-live fashion.
4. Each student may bookmark a segment or write private notes. A student joining late may fetch saved segments, then subscribe to new ones, de-duplicating by sequence.
5. The authorized demonstrator finishes. Kyu offers one **prepared simulated lecture summary** to eligible viewers. A later, separately approved optional model test may generate a summary once from synthetic text; no automatic AI usage is assumed.

## Proposed minimal data/authorization contract (to review, not implement now)

- **lecture_sessions:** opaque ID, demo course scope, publisher owner, simulation source, started/stopped timestamps, status, transcript revision and retention deadline.
- **lecture_memberships:** session + authenticated user ID, student/publisher role and revocation state. M1 courses are *per-user*; they are not by themselves a shared class enrollment table. Do not derive class-wide privileges from a guessed course_id or open topic name.
- **lecture_segments:** session ID, monotonically increasing sequence, source = simulated, text, sample timestamp, published_at; immutable once finalized. Never serialize private auth credentials.
- **lecture_bookmarks / private_notes:** user-scoped data; never broadcast to the class by default.
- **lecture_summaries:** one prepared shared demo summary, visibly marked simulated; future generated summaries require explicit provider/privacy approval.
- Any new tables require **an additive, reviewed migration** and membership-based RLS, with tests for guessed IDs, revoked membership, two distinct users and publisher-only writes. Do not piggyback on academic_items/personal_task_states or weaken their RLS.
- **Realtime:** use private authenticated channels with server-authorized broadcasts. Store durable segments in PostgreSQL and use Realtime for notifications/fan-out; reconnecting clients fetch missing rows and deduplicate by sequence. Avoid client-side publish rights for students.

## Free-plan and cost guardrails

- First scope: 1 synthetic professor/publisher + 2–5 student test accounts, 10–30-minute scripted sessions, one broadcast per 15–30 seconds.
- No speech-to-text API, recording, Meet streaming API, paid transcription, user-provided OAuth tokens, automatic cloud AI call, new paid infrastructure or plan upgrade in this iteration.
- Usage depends on all project traffic. **Confirm current Supabase Free quotas** (Realtime concurrent clients, message counts/throughput, database/storage) against official billing dashboard before implementation. Cap sessions, segment length, recipients and replay. For example, 30 minutes / 20 seconds = 90 published segments; 5 readers imply roughly 450 segment deliveries, plus publication/other messages. This is a planning approximation, not measured usage.
- Use fictional lecture text only. If any external LLM is later used, keep the key server-only, implement explicit spend/usage ceilings, and clearly label the generated-vs-prepared summary. In the all-simulated demo, there is no *incremental transcription or summarization API charge*, not a guarantee of zero total hosting cost.

## Privacy, permissions, provenance

- Instructor authorization is necessary for real lectures but may be **insufficient** to record other participants; future real audio and shared transcripts require school policy, participant notice and appropriate consent/legal basis, retention limits, deletion/revocation and authorized access.
- No unapproved student lecture recordings, scraped Google captions, third-party meeting bot, hidden capture, or Google-branded claim of official transcription.
- Distinguish: **Simulated transcript** (fixture); **Live Realtime delivery** (actual Supabase); **Prepared summary** (fixture). These statuses must be apparent in the UI and the presentation.
- The transcript is never official coursework submission evidence. Personal completion and provider submission states remain independent.

## Acceptance checklist for the experiment

- [ ] Dedicated experiment branch, owner-reviewed schema/RLS; no M2/M3A/UI branch collisions
- [ ] Two or more authorized student accounts see ordered synthetic segments from exactly one session publisher
- [ ] Non-member, revoked member and guessed-session requests are rejected server-side and by Realtime authorization
- [ ] Reconnect after deliberate network interruption catches up without duplicated/out-of-order text
- [ ] Private bookmarks are visible only to their author, never to other students
- [ ] One prepared summary appears after Finish, never as an unverified AI-generated result
- [ ] Visible consent/provenance text and simulation labels remain present in UI/screenshots
- [ ] No Meet audio, STT, paid API, new deployment, secrets or remote migrations without separate authorization
- [ ] Theme/mobile review preserves approved Kyu UX; usage measured against Free-plan limits

## Roadmap gates

**L0 documentation:** this specification (current status).  
**L1 simulated broadcaster:** actual Supabase connection and class authorization.  
**L2 prepared summary + personal bookmarks:** student-facing demo experience.  
**L3 future authorized transcript import:** legal/policy and Google Workspace plan/access review.  
**L4 future one-source live audio transcription:** separate feasibility, cost/privacy and capture-source approval.

**Owner:** technical lead prepares independent architecture and privacy/cost test plan. Mae approves future UX; Leah remains solely responsible for M2 task CRUD. This document does not authorize anyone to perform protected remote changes.
