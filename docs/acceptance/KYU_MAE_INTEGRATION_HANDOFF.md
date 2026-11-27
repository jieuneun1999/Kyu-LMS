# Mae integration handoff

The candidate's protected UI files are byte-identical to the pre-wave `557bcf5` baseline. This handoff supplements the existing [backend integration contract](KYU_BACKEND_INTEGRATION_CONTRACT.md).

- Bind Google Classroom materials to `classroomMaterials` and retain CourseBridge materials on their current path. Render topics, native attachment types and source links using the approved layout.
- Give checklist controls to personal tasks. Show provider status and the actual submitted time for coursework when a provider receipt contains it. Kyu's API and database reject checklist writes for provider items.
- Surface optional Classroom scope distinctions and confirmation resend on their existing screens. Required Google access and optional Materials, Announcements, Topics and Drive remain distinguishable in the API.
- Use the assistant's structured connection, permission, indexing, retrieval and model states in the existing drawer. Preserve the existing course navigation, layout, and interactions while binding these states.
- Acceptance requires a visual readback of each changed state in the approved design and an authenticated refresh after a sync. Provider data and deterministic backend evidence are recorded in the [verification report](KYU_CODEX_INDEPENDENT_VERIFICATION.md).
