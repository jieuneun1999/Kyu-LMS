# Kyu Lecture Companion — Claude Design prototype (Stage 2)

**Date:** November 18, 2026 (Asia/Manila)
**Status:** DESIGN REFERENCE ONLY — no application code, schema, API, migration or deployment.
**Baseline inspected:** `main` at `98a40b4`
**Experiment context:** [Lecture Companion simulated pilot v0.1](../../experiments/KYU_LECTURE_COMPANION_SIMULATED_PILOT_v0.1.md)
**Live canvas:** https://claude.ai/artifact/N6vhQnTBkM7YBiXAeG1gSG (private until the owner shares it from the canvas Share menu)

These files are the source of the Claude Design canvas. They are Claude Design components (`<x-dc>` markup plus a `DCLogic` class), so they need the Claude Design runtime (`support.js`) and do not run as plain HTML pages. Read them for layout, tokens, copy and state behavior; build the real UI in the Next.js app with existing components.

## Frames

| File | Frame | Size |
| --- | --- | --- |
| `Main.dc.html` | 1 · Course Lectures — Desktop (Course Workspace with `Updates · To-dos · Lectures`) | 1440 × 900 |
| `Lectures-Mobile.dc.html` | 2 · Course Lectures — Mobile | 390 × 844 |
| `Companion-Desktop.dc.html` | 3 · Lecture Companion — Desktop (Notes · Transcript · Summary, AI drawer) | 1440 × 900 |
| `Companion-Mobile.dc.html` | 4 · Lecture Companion — Mobile (AI bottom sheet) | 390 × 844 |
| `Settings-Desktop.dc.html` | 5 · Google Meet card in Settings → Account & Connections — Desktop | 1440 × 900 |
| `Settings-Mobile.dc.html` | 6 · Google Meet card in Settings — Mobile | 390 × 844 |
| `Handoff.dc.html` | Codex handoff: component inventory, interaction map, layout rules, UI state, tokens, provenance labels, consistency report | page |
| `canvas.json` | Canvas layout index | — |

Every frame has a **Dark** tweak (Blueberry Sorbet dark tokens); the desktop rail's moon button toggles it live.

## States covered

- Lectures: upcoming with Meet link, upcoming without link (Join disabled with reason), ended with notes/transcript unavailable, ended with transcript and summary available.
- Companion (via the dashed "Prototype states" bar, which is not part of the student UI): before lecture, after lecture × transcript available / unavailable / permission required / processing / simulated live (with "No Google Meet audio is being captured" banner and a demo-publisher control).
- Notes save (auto after idle, Ctrl/Cmd+S), bookmarks to Key points, Ask Kyu with lecture context and source eligibility.
- Google Meet card: not connected, checking, connected, additional permissions required, reconnect required, transcripts unavailable, disconnect confirmation.

## Deviations from the design brief (code was treated as authority)

- Mobile bottom nav in `mobile-nav-bar.tsx` is Home · My Work · Courses · **Settings** (the brief said Updates); frames match the code.
- The shell still reads "QCU Academic Hub"; frames keep that string.
- No Google Meet logo is drawn; the card uses a neutral camera icon in the existing logo tile. Use an approved brand asset when implementing.
- Every lecture row opens the single IPv4 Subnetting fixture companion; rows only pass their session/transcript state.

## Not included (by design)

- No embedded Meet, camera/mic/recording controls, or live capture of Meet captions or audio. Join opens the official Meet URL in a separate tab; transcripts appear only after the meeting, when one exists and the student has access.
- No "lecture in progress" state or side-by-side Meet + Kyu frame yet (possible follow-up).
- Nothing is connected to Google, Supabase or Gemini; Join/Connect show notices and AI replies are fixed text.
