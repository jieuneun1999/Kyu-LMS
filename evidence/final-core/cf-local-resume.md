# FINAL-CORE-CF-READY lab evidence

- Source baseline `0bccde5e0d4253fc5898cb652d92303e912c77c8` with scoped working changes. Restored Kyu build `FQ8H7SXbylSvfHtQeW3O9` and the previously built CourseBridge standalone.
- `verify-cloudflare-assets.mjs` passed on the restored serving topology and bound 80 served assets to their hashes. The package measures 82 files and 1,827,563 bytes. Largest file is 241,720 bytes.
- Fresh Kyu contract suite 83/83 and database suite 35/35. CourseBridge 21 passed with two native-only skips. Local authentication HTTP harness 20 passed.
- Headed Learn 503 while n8n was still starting. Plan 200, anonymous 401, unavailable synthetic course 404. The extension inventory timed out twice and the browser operator used isolated headed Edge. Each completed synthetic probe recorded scoped sign-out.
- Fresh workerd Kyu result 500 for both health and sign-in, with the middleware manifest diagnostic. Linux runtime unavailable after bounded Ubuntu-only probes.
- Independent source review identified an uncertain-create recovery issue in the static client and overrideable loopback bindings in service templates. Both were corrected and independently re-reviewed. This review did not execute the static client or Linux service units.
- Full results and outstanding checks are in [the acceptance matrix](../../docs/FINAL_CORE_LOCAL_E2E.md).

## Cleaned release candidates

- The owner added sample cleanup before acceptance. The cleaned same-origin build `sxjyH9I_yKjXD2GkI0mTO` serves the normal local app. Hybrid build `Q-0E9JruS_yBYyWSbNI-9` is on 3445 and its 80 current assets verified from 3446. No legacy sample markers were found in either current browser build. The regular proxy returned 404 for the experiment.
- CourseBridge normal synthetic reconnect, sync, receipt and teacher feedback/deadline replay passed. Two audited QA scratch scopes each returned count zero. The visible mobile sheet reached its returned receipt and Escape exited it.
- n8n readiness recovered. The actual Learn/Practice/Plan, signed feedback, refusal and abstention passed. The fresh PDF link rendered page 3 in isolated Edge at desktop and mobile sizes. Mobile initial zoom needs horizontal scrolling. The 390×844 Home watermark overlaps its greeting.
- Cleaned fallback/hybrid and fresh isolated CourseBridge builds passed. Kyu typecheck, focused lint, 83 contracts and 35 database tests passed, as did 21 CourseBridge tests and 2 native PostgreSQL cases. Final scan checked 608 source and 419 browser files against nine configured values with zero findings.
