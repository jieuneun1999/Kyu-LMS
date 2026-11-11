# M3B — Simulated External LMS API Test Plan v1.2

**Status:** Approved simulation plan, NOT an integration with Microsoft Teams or Graph.
**Owner:** Assigned after M3A feasibility and M2 coordination; no implementation authorized by this document alone.
**Authority:** [Master Plan v1.2](../product/Kyu_Master_Implementation_Plan_v1.2.md); [ADR-002](../decisions/ADR-002_2026-11-08_PROVIDER_PILOT_AND_SIMULATION.md).

## Goal

Prove Kyu can integrate with a second independent **Teams-style simulated LMS** using REST APIs and controlled synthetic teacher/student accounts. The mock provider is our own software and stores synthetic course, assignment, and submission records. It does not communicate with Microsoft infrastructure.

## Minimum provider interface

- GET /courses — demo student classes/courses.
- GET /assignments — assigned demo coursework with due dates and source identifiers.
- GET /assignments/:id — details and permissible simulated attachment types.
- POST /submissions — explicit demo submission request linked to the simulated student and assignment.
- GET /submissions/:id — mock service authoritative response for **simulated** submission state.

A tiny test teacher interface or guarded fixture script may create synthetic assignments, but no full teacher dashboard or complicated Microsoft UI clone is required. Implement appropriate request authentication and isolation even for demo users. Separate mock API from Kyu's student task storage.

## Integration design

- Define a typed simulated provider adapter that can normalize provider IDs and coursework into Kyu's canonical academic schema.
- The M1 database currently restricts provider strings. Before persisting mock data, review an **additive schema migration** for a dedicated simulation provider ID (for example, simulated_lms) and provider environment/source mode. A mocked Microsoft source must not masquerade as a real microsoft_teams record.
- Support demo assignment detection in Kyu, detail and due date display, student submit confirmation, and subsequent GET verification from the mock service.
- Keep **mock-verified** separate from official provider verification. A mock service can confirm its own synthetic submission but that does not mean a student has turned in anything to Microsoft Teams.
- Label interface elements **Simulated LMS (Teams-style demo)** and receipts **Simulation confirmed**; never use official Microsoft-issued status badges, Microsoft account connected claims, Microsoft Graph permissions or real provider URLs.
- Preserve Mae's frontend visuals and Leah's M2 Personal Task ownership. Use existing S05 submission layout with only accurate status/behavior changes.

## Acceptance

1. Teacher/test fixture creates a new synthetic assignment in the mock provider.
2. Kyu fetches the assignment through a real HTTP API request and maps correct provider provenance.
3. Student initiates a simulated submission from existing S05 UI.
4. Mock service records the transaction and returns a mock submission ID.
5. Kyu independently reads the mock submission and shows **Simulation confirmed**, never **officially submitted to Microsoft Teams**.
6. Wrong demo student, missing assignment, duplicate submit, network error and mock timeout fail visibly and do not generate fake verified provider receipts.
7. All flows work without Microsoft Graph permissions, school Microsoft accounts or credentials.

## What this does NOT prove

No school consent, real Microsoft Teams OAuth, tenant admin permissions, Graph Education assignment sync, Microsoft resource upload, official Microsoft gradebook or actual Teams submission. These remain future conditional integration targets, documented in v1.1 history.

## Prerequisite and handoff

Before coding M3B, assign an owner, define a mock service's authentication/seeding contract, decide shared normalized types and provider enum migration, then coordinate the concurrent M2/M3A branches. Avoid editing the same Zustand and submission files simultaneously.
