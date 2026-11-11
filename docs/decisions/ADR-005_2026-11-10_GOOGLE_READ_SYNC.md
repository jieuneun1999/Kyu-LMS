# ADR-005 — Google read sync ownership, content and retention

Status: owner-approved product decisions; local implementation reviewed. Hosted migration application remains a separate protected gate.

The existing schema limits every academic title to300 characters and deliberately denies students provider-content writes. Classroom coursework IDs are unique within a course. The current authenticated store also adds fixture courses automatically. These constraints prevent a truthful, lossless live read integration.

The owner selected full Google content and retention of stale records. A new forward migration permits Google titles up to3000 characters; personal and other titles retain the300-character limit. Descriptions are validated to Google's30000-character limit without truncation. Full text appears in item detail; summaries truncate visually. RLS and composite ownership foreign keys remain in force. Existing applied migration files remain byte-identical.

The server obtains the existing encrypted grant under the signed-in Kyu owner. A service-only transactional RPC binds a sync lease to that owner, connected account and credential generation. Only GET requests reach the Classroom read API. Upserts use account plus the serialized pair of course/work IDs, preserve canonical UUIDs, and initialize personal progress only when absent. Personal progress has its own authenticated invoker RPC and concurrency version. No provider submission or receipt is created.

Missing, archived and inaccessible records remain saved and visibly stale. Partial refreshes do not advance the last-successful-sync timestamp. Failed reads retain confirmed data. A disconnected account's saved coursework remains visible as stale. Interrupted leases expire; the UI permits retry and the next begin records the interrupted run. This costs some retained storage, but preserves student work and avoids interpreting a partial response as deletion.

The normal workspace contains real saved data. Samples require an explicit labeled, session-local opt-in, reset on account switch. A missing G2 snapshot RPC preserves M2 reads through the existing task API contract and explicitly reports provider setup pending. Other read failures retain the last confirmed client snapshot and show an error; they never generate provider fixtures.

Browser upserts were rejected because they would weaken provider ownership. Per-row privileged writes were rejected because partial writes could claim false success. Automatic deletion was rejected by the owner. Background sync, announcements, Drive and provider writes remain outside this packet.

References: [Google CourseWork contract](https://developers.google.com/workspace/classroom/reference/rest/v1/courses.courseWork), [active packet](../M3A_G2_RUN_PACKET.md), [acceptance evidence](../M3A_G2_ACCEPTANCE.md).
