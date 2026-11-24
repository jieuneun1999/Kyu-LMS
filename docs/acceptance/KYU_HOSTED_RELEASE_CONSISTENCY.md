# Kyu hosted release consistency

November 24, 2026 · Phase A readback

The local main and GitHub main both identify source **62fd0a371d731739a3e47f2dc59bb70f65c91cd6**. The working tree has prior owner edits, untracked deployment tooling and acceptance files. The Pages commit tag identifies the packaging baseline. The observed running build IDs and release receipts below identify the actual deployed artifacts.

| Service | Public deployment | Active Azure build |
| --- | --- | --- |
| [Kyu](https://kyu-academic-hub.pages.dev/sign-in) | 289725a3-bba2-47a4-82fc-410d312ffab9 | sMoL7rO-1wUBV11blopXe |
| [CourseBridge](https://kyu-coursebridge.pages.dev/login) | b0285e04-4abc-42b2-9314-638ad9e551ce | XTOt360yQ1YNxPAYUHXEv |

Both Pages placements reported production success with Functions. The Cloudflare tunnel was healthy with four connections. The two VPC service targets point to Azure loopback ports 3447 and 3557. Each live Next.js process reported the matching build ID in its working release. Kyu sign-in and CourseBridge login returned HTTP 200 through their public domains. The CourseBridge root returned a redirect to its application route. Authenticated public academic-data used private, no-store. The [previous Pages rollout receipts](KYU_AZURE_STAGING_RECEIPTS.md#cloudflare-pages-production-rollout--november-24-2026) contain the original asset parity and Google callback verification.

The Azure public and private app units, n8n, and the knowledge worker timer were active. n8n's read-only workflow database showed the expected workflow active at version 196ae213-cf4c-435b-83a5-2239ecc49bfd. A timer trigger was observed. The hosted CourseBridge OAuth client includes the exact public Kyu callback. Both student Classroom connections retain the approved read scopes in Supabase. Fresh Classroom teacher roster and OAuth consent were outside the observed browser access.

Both Kyu app processes and the timer's worker process have the same four pilot configuration counts. The exclusion map has two owners and eight mappings. The legacy Classroom-to-CourseBridge study map has one owner and three mappings. The synthetic-study and Classroom PDF allowlists each contain two owners. Recheck native indexed access and supported archival before replacing these maps; preserve course and document authorization for other users.

## Separate transcription setting

The owner authorized enabling transcription on the public Kyu Azure service. After restart the effective setting was true with no scheduled expiry. Existing settings remain 900 seconds and $0.03 per session, with 25-second clips. Lecture AI summaries read back disabled. No browser microphone or provider transcription request was made in this run. Both public login routes were reachable after the restart.

## Private staging deployment and public release status

GitHub main read back the My Work change at commit e7dd7db9376b0b36d4e812439572aefd991e3b57. Azure private Kyu is serving build 9kkgkcPAUkQ6aVOhFcTxW under release demo-cleanup-9kkgkcPAUkQ6aVOhFcTxW. The changed source file hashes matched the published code. The service returned 200 for sign-in, redirected signed-out My Work to sign-in, and served the new status bundle with the expected file hash. The first attempted activation rolled back before the protected module path was repaired. The verified active release resolves Next.js from the prior immutable, matching dependency tree.

An authenticated staging replay returned 200 for My Work and academic data, fetched 14 referenced client chunks and the new status bundle, and saw Student B's eight current courses. The anonymous academic request returned 401. All four Azure app listeners returned 200 on their sign-in routes. n8n and the knowledge timer stayed active, and the effective public transcription flag read back true.

The public Kyu and CourseBridge sign-in pages both returned 200 after the staging update. Cloudflare still reports the two production deployments above as successful. CourseBridge requires no frontend release for its live enrolment and academic-data changes. Kyu's new public asset package must be promoted with its matching Azure public runtime. Wrangler lacked an authenticated upload session. Production Pages, the tunnel, and routing kept their verified configuration.

## Public cleanup candidate

Azure built candidate `3dHTL-4NAv4HSMdghmI2u` for the production Kyu origin. A separate loopback listener ran against the production service configuration. Both approved student sessions opened My Work and academic data, saw zero exact retired course and item IDs, and received 404 for the retired citation. Anonymous academic-data returned 401. The matches are by ID. The selected QA documents remain suppressed at the source index as well.

The verified Pages package combines 91 new static assets with the retained prior-build assets. It preserves the existing Pages Worker, headers, route configuration, and Azure gateway binding. Upload and validate the package before switching the Azure public release, so both old and new client assets resolve during the cutover. Candidate verification does not establish live Pages publication.

## Production promotion

Cloudflare production deployment `ed7d73b3-bcb4-4693-b591-3809034aded0` serves the matched Kyu release from GitHub source `8c46c9b`. All 111 immutable asset URLs matched the verified package, including 91 from the new build. Kyu sign-in returned 200 and anonymous academic-data returned 401 before switching the Azure public runtime.

Azure then promoted `3dHTL-4NAv4HSMdghmI2u` behind the canonical Pages origin. Production sign-in, the signed-out My Work redirect and anonymous academic-data passed. Azure confirmed that public lecture transcription stayed enabled. The prior Pages asset set remains available for existing clients and runtime rollback.

Both approved students reached public Home, Courses and My Work with HTTP 200 after sync. The authenticated workspace snapshots contain zero of the audited retired course and item IDs. Both students still see Ethics and Purposive Communication. Public CourseBridge login returned 200.

Both public My Work pages showed Submission status and the CourseBridge explanation on desktop and at 390 pixels. Neither checked QA title appeared, and neither viewport overflowed horizontally. The browser run captured all four results and screenshots before it hung during cleanup. The separate authenticated HTTP replay exited cleanly.

Live Plan returned 200 for both students. CourseBridge Practice returned a grounded response about priority queues. Both students downloaded the exact indexed Discrete Mathematics Classroom workbook, and anonymous reads were denied. Classroom Learn returned `503 MODEL_UNAVAILABLE` on both attempts. Azure logged generation failures with zero output tokens, including provider 503 responses. Kyu, CourseBridge, n8n and the knowledge timer were active. Generation across both providers remains unverified after this cutover.
