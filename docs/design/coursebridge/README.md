# CourseBridge prototype — design reference

`CourseBridge_Prototype_v1.dc.html` is the source of the interactive CourseBridge prototype built in Claude Design on November 12, 2026. It is the **visual and interaction reference** for M3B, not production code.

- **Live artifact:** https://claude.ai/artifact/GzGoL7X67tBxv3UJqBEdwD (private until the owner shares it from the artifact's Share menu).
- **Runtime:** the file is a Claude Design component (`<x-dc>` markup + a `DCLogic` class). It needs the Claude Design runtime (`support.js`) and will not run as a plain HTML page. Read it for layout, tokens, copy and state transitions.
- **Implementation:** see the [M3B handoff](../../handovers/M3B_COURSEBRIDGE_SIMULATED_LMS_HANDOFF_v1.0.md) §4.3 for what to keep and what to replace.

## What the prototype demonstrates

- Teacher: overview with clickable summary tiles, classes with join codes, class workspace tabs, assignment create/edit/publish/archive with version-in-place edits, submission review with feedback and Return, materials with versioning, announcements.
- Student: enrolled classes, join by code, published assignments, detail with a three-step turn-in (attach → confirm → turned in), undo before return, returned feedback.
- Both: light / dark / system appearance, persistent "Simulation Environment" label, "Simulated submission — CourseBridge Demo" on every submission, inline validation, toasts, empty states, Escape-to-close drawers, 390 px mobile layout.

## Tokens

Light values derive from Kyu's default **Blueberry Sorbet** appearance ([tokens JSON](../appearance/kyu-appearance-tokens.json)): primary `#3F55B5`, canvas `#F2F5FA`, border `#DFE5EF`, text `#141B2E`. The dark palette follows Blueberry Sorbet dark (canvas `#0E121D`, surface `#161B29`, border `#262D40`, text `#E7EBF5`) with the accent derived from the brand colour. CourseBridge keeps a light sidebar on purpose so it reads as a separate product from Kyu.

## Prototype-only behaviour to replace

| Prototype | Real CourseBridge |
| --- | --- |
| `localStorage` demo state, "Reset demo data" | Supabase records; dev-only seed reset script |
| Teacher/Student toggle | Two real demo accounts and sessions |
| File name + metadata only | Upload to a private bucket with size/MIME checks and SHA-256 |
| Seeded materials marked "Metadata only" | Real synthetic files with signed downloads |
| Readable ids (`asg_net_001`) | UUIDs; readable ids become seed slugs |
