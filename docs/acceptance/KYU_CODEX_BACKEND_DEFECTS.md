# Independent stabilization defect record

| Observation | Classification | Disposition |
| --- | --- | --- |
| Briautomates has a confirmed Auth user, a disconnected Classroom grant and saved coursework. | Current account and deployment state | Preserved existing data. A reset would also require a valid provider grant and the deployed candidate to exercise the new path. |
| The published OOP PDF has an index, but Briautomates has zero accessible entitlements for the lesson. Student 2 is enrolled in Discrete Mathematics only. | Hosted OOP access gap | Existing public Discrete Mathematics verification passed. Fresh OOP authorization and retrieval remain open. |
| Hosted Supabase lacks the stabilization migration revisions and Azure has no academic-sync timer unit. | Rollout gap | No hosted schema, worker or Cloudflare changes were applied. |
| Legacy pilot allowlist helpers are still defined in `pdf-policy.ts`. | Source audit | No caller found in `src` or `scripts` for the legacy helpers. Explicit synthetic fixture tooling still reads its own allowlists. The regular provider-backed test succeeds with pilot environment lists removed. |
| The M3B test migrated a bare sandbox lacking `realtime`. It also expected the global worker claim to pick its new material before older seeded materials. | Reproduced verification harness defects | The harness now loads the existing Realtime fixture and constrains the test job claim to the class it creates. The assistant assertions use the current teaching reply contract and verify internal source identity. The repaired HTTP suite passed 10/10. |
| Browser UI requires Mae adoption of additive resource and progress contracts. | Frontend integration gap | Backend response and database mutation behavior verified independently. The protected UI was outside this packet's write scope. |

Application code was unchanged during this verification. The harness correction is confined to `tests/e2e/m3b-simulated-lms.e2e.mjs`.
