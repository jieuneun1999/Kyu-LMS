# Lecture Companion API

All routes use the verified Kyu account and `X-Kyu-Student` workspace identity header. POST requests also require the configured same origin. Resource IDs are UUIDs. Every response uses the existing private, no-store academic envelope. Access and writes are checked against the exact account and course membership.

| Route | Method | Input and result |
| --- | --- | --- |
| `/api/lectures/{courseId}` | GET | Returns `canPublish` and the visible lecture list. An unassigned course returns an empty list. |
| `/api/lectures/{courseId}` | POST | Requires instructor membership. Takes `title`, `date` (YYYY-MM-DD, Manila), `start`, `end` (empty if omitted), and `meetUrl`. Returns the published UUID. |
| `/api/lectures/{courseId}/{lectureId}` | GET | Returns lecture metadata, bounded transcript sorted by sequence, the viewer’s own notes and bookmarks, capture state and limits, and the saved study summary. |
| Same detail route | POST | Instructor actions `edit`, `cancel`, `start`, `end`, `share`. Edit takes the same fields as publish. Start requires `source` (`microphone` or `upload`) an explicit `noticeAccepted:true` and a client-generated publisher UUID. Start returns the publisher UUID and stored deadline. A replay with the same UUID returns the original active session. The owner can end an orphaned session from a separate tab. |
| Same detail route | POST | Viewer actions `notes` (`body`, up to 12,000 characters), `bookmark` (UUID `id` and exactly one `sequence` or short `text`), `unbookmark` (`id`), and `summary` (finished, explicitly approved transcript only). |
| `/api/lectures/{courseId}/{lectureId}/audio` | POST | One finalized WebM or WAV binary body with publisher, clip and sequence headers. Returns the saved sequence. |
| `/api/ai/chat` | POST | Optional `lectureId` in Learn or Practice. The server checks the lecture against the selected course and the account’s access. Course-only and Plan requests still use the existing paths. |

The audio route uses `X-Kyu-Publisher`, `X-Kyu-Clip` and `X-Kyu-Sequence`. The database reserves a clip before the provider request and records the result against the same UUID. A repeat reservation cannot trigger another provider call. The browser uses a fresh recorder for each clip, stops tracks on exit, and ends the session if it cannot keep up. Ending discards the unfinished clip and aborts pending work. The transcript discloses potentially missing speech.

Realtime sends a private empty change notice after commits. The browser refetches through the authenticated route, with another fetch after subscribe/reconnect and periodic catch-up. Stable sequence numbers determine display order. Bookmarks and notes remain separate from the shared feed.

Join accepts the canonical HTTPS Google Meet meeting-code URL and opens a separate tab with `noopener noreferrer`. The instructor supplies the link through the existing Course Workspace.
