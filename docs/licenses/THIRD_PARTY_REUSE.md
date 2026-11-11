# Third-Party Reuse Ledger — QCU Academic Hub

**Status:** PRE-INSTALLATION; October 24, 2026. No source copies or packages have been recorded as adopted.

The upstream MIT **candidate list R01–R16** is in [Implementation Plan v1.0, section 6](../product/QCU_Academic_Hub_Implementation_Plan_v1.0.md). Published MIT source licensing does **not** mean a QCU institutional approval, security audit, or automatic permission to copy unrelated assets or transitive dependencies.

## Record each actual adopted dependency or copied component

| Repository / package | Type (dependency / copy / study-only) | Exact version/tag/commit | Verified license and URL | Copyright / NOTICE disposition | Security and compatibility review | Milestone | Status |
|---|---|---|---|---|---|---|---|
| `@supabase/supabase-js` | dependency | 2.119.0 | MIT; [source](https://github.com/supabase/supabase-js) and installed LICENSE inspected | Package includes Supabase copyright and MIT notice | Compiles with existing Next 16.4.3; live auth and RLS checks; advisory result recorded in M1 execution evidence | M1 | Development |
| `@supabase/ssr` | dependency | 0.12.7 | MIT; [source](https://github.com/supabase/ssr) and installed LICENSE inspected | Package retains 2022-2023 Supabase MIT notice | Current cookie getAll/setAll API inspected; proxy, callback and refresh tested | M1 | Development |
| `server-only` | dependency | 0.0.1 | MIT; installed package manifest and [React source](https://github.com/facebook/react/tree/main/packages/server-only) | Package-managed MIT marker, no source copied | Build enforces server-module imports | M1 | Development |

## Rules

1. Verify the **selected version's** license, not just the latest default branch.
2. Check transitive dependencies and maintenance/security advisories before integrating.
3. Preserve required copyright and license notices for reused source and assets.
4. Differentiate **inspiration** from source-code copying; do not relabel Apache-2.0 as MIT.
5. Keep credential tokens and personal academic data out of copied configuration, demos and documentation.
6. Update this ledger in the milestone PR whenever a component is added, replaced or removed.
7. Record permission/license exceptions in a documented decision before installing them.

This ledger is a compliance **tracking artifact**, not a statement that a security or legal review has been completed.
