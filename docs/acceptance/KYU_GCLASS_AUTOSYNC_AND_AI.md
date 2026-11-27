# Classroom automatic sync and AI

November 28, 2026. Agreed implementation boundaries and outstanding acceptance.

## First connection and recurring work

Ask for optional Drive read access during the first Classroom consent, alongside role-appropriate read scopes. A valid core coursework grant must continue when a student declines Drive. Use the actual returned scopes. Missing optional scope should identify which feature needs reconnection. Once a student enrolls and authorizes access, server-side eligibility must come from their provider grant, course membership, and the current document link. Google can still require a test-user entry while its OAuth app is in Testing.

The current Azure timer invokes the approved PDF discovery/embeddings worker every two minutes after a completed run. It is not a complete academic sync. Reuse the existing per-account lease and add bounded due-account scheduling for core academics. A five-minute starting interval with one concurrent account per VM is a proposal pending observed load and propagation. Keep embedding queue work off the academic sync path. Use the same sync service for the callback, stale workspace refresh, scheduled polling, and manual fallback. Provider errors back off, and a partial response does not advance the full sync watermark.

## PDF and assistant evidence

Use the authenticated student’s access to the course, published post and Drive PDF before serving indexed content. Store one canonical source and embedding revision for the same provider identity and digest, and track current access per account. Neither enrolment alone nor a teacher grant substitutes for the student’s Drive permission. Retain existing versioned indexes and hard bounds for file size, page extraction, requests, and queue leases. Incrementally replace Classroom UUID/source pilot gates while preserving CourseBridge’s current knowledge policy.

The hosted OOP workbook record has an active NVIDIA Nemotron 3.5 index. The inspected synced OOP accounts had no accessible link to that index at the time of the readback. This is an entitlement gap. It does not establish a generation outage. The previous hosted `503 MODEL_UNAVAILABLE` remains open until a new valid retrieval is traced through n8n and the configured generation providers. With the prepared equipment checkout PDF, the unique test fact is the one-day grace rule and the 120-peso late fee at six overdue days.

Track distinct rendered states for missing permission, disconnected or expired, no accessible source, awaiting indexing, model unavailable, and successful grounded answer. Keep Learn, Practice, and Plan behavior unless the owner and Mae approve a visual change.
