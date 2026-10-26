# ADR-001 — MVP Provider Scope and Student-Initiated Submissions

**Status:** ACCEPTED by product/technical lead for the November 26, 2026 MVP target  
**Date:** October 26, 2026  
**Previous decision:** v1.0 read-only external LMS integration and original LMS submission only

## Context

The proposed QCU Academic Hub MVP originally unified read-only LMS academic records and local task management, linking students to the original LMS to submit. The group now prioritizes **submitting supported coursework from within the student hub**, without taking over teacher workflows or permanently duplicating files.

External provider constraints: Google restricts third-party modification/turn-in to coursework associated with the developer project through creation or an add-on attachment. Microsoft Graph provides Education Class submission operations but requires QCU's Entra tenant administrator to consent to `EduAssignments.ReadWrite`; a school `.edu` account is insufficient.

## Decisions

1. Active November providers **Google Classroom and Microsoft Teams for Education**; Canvas deferred.
2. **Classroom Draft add-on** is the preferred teacher-in-Classroom approach. Teachers attach the add-on to supported assignments; QCU Hub uses student OAuth + Drive and Classroom APIs to submit and verify only those items. No new Hub teacher authoring portal and no public Marketplace launch in the November core.
3. **Teams Graph Education** student-delegated upload/submit/verification is target, **conditional on written tenant admin consent and approved test environment**. Request authorization early using the project checklist.
4. A modular monolith on **Next.js + TypeScript** with Supabase Auth/PostgreSQL RLS; no n8n on submit path, no new microservice by default.
5. The original LMS/Drive/SharePoint is authoritative for submitted document and official state. QCU Hub stores academic content, user task progress, provider identifiers, submission attempt and verified status metadata; no permanent duplicate PDF/DOCX by default.
6. Submission UI belongs in **S05**, not a fifth primary navigation destination. Missing capabilities yield a provider-link fallback.
7. Four primary screens and **Linear-first Quiet Academic** brand remain unchanged; student-centric IA and design preserved.
8. AI is read-only, source grounded and privacy gated; never submits autonomously.
9. A **real verified provider state** is mandatory for claiming live submission. Test/draft/synthetic demo environments must be labeled separately.

## Consequences

- **New code:** Add-on iframe view endpoints, Graph delegated OAuth/tenant consent, two provider adapters, upload/attach/submit/verify orchestrator, scoped audit tables, error recovery and security tests.
- **New UX:** S05 upload/capability/confirmation/pending/receipt/fallback; separate local Done and LMS Submitted.
- **New dependencies:** teacher/test-user Education licensing and installation policy, Google Draft test registration, QCU Graph admin consent.
- **Release risk:** one or both integrations may remain demo/fallback if external permissions are denied. Do not promise universal submission.

## Supersession and references

Active contracts: [UX v1.1](../product/QCU_Academic_Hub_Frozen_Screen_Structure_v1.1.md), [Master Plan v1.1](../product/QCU_Academic_Hub_Implementation_Plan_v1.1.md), [Submission Design v1.1](../design/QCU_Academic_Hub_Submission_Design_Addendum_v1.1.md), [Google Draft Pilot](../integrations/GOOGLE_CLASSROOM_ADDON_DRAFT_TEST_PLAN_v1.1.md), [Teams Admin Request](../integrations/MICROSOFT_GRAPH_ADMIN_CONSENT_REQUEST_v1.1.md).

v1.0 UX and implementation docs are retained as the prior historical contract; the frozen visual **art direction** v1.0 continues unchanged.

**Authority:** Architecture target accepted; no statement here certifies actual Google/Microsoft authorization, publication, successful integration, or deployed backend.
