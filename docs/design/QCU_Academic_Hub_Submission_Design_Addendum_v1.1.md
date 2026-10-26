# QCU Academic Hub — Submission Experience & Visual System Addendum v1.1

**Status:** APPROVED DESIGN CONTRACT ADDENDUM, component tokens remain provisional  
**Date:** October 26, 2026  
**Art-direction authority:** [Frozen Visual Reference Baseline v1.0](./QCU_Academic_Hub_Frozen_Visual_Reference_Baseline_v1.0.md) — **Linear-first Quiet Academic remains unchanged**  
**Working component proposals:** [Brand Direction + UI Design System Lite v0.1](./QCU_Academic_Hub_Brand_Direction_and_Design_System_Lite_v0.1.md)  
**Functional authority:** [Frozen Screen Structure v1.1](../product/QCU_Academic_Hub_Frozen_Screen_Structure_v1.1.md), [Master Plan v1.1](../product/QCU_Academic_Hub_Implementation_Plan_v1.1.md)

## 1. Decision: integrate submissions without changing the visual identity

Keep: compact light sidebar, exactly four primary destinations, main Next Up task list, integrated quiet week preview, latest updates, restrained Campus Blue, white/off-white surfaces, disciplined typography, minimal iconography, source transparency. **Submission stays in S05 Academic Item Detail.** Never introduce a fifth `Submit` tab, persistent upload widget on Home, professor admin dashboard, Chat-first layout, giant analytics cards or excessive LMS branding.

**The same student-oriented shell must cover Google Classroom, Microsoft Teams and local tasks.** Provider eligibility changes what action is shown, not the entire page design. Canvas is deferred from November image-generation prompts, mock academic data, and setup picker.

## 2. Shared component inventory and proposed behavior

| Component | Design rule | Function |
|---|---|---|
| `ProviderIdentity` | Small neutral icon/text, consistent size | Google Classroom / Microsoft Teams / Personal; source not proof of sync |
| `PersonalProgress` | Quiet compact text/check affordance | To do, In progress, Done; **never official Submitted** |
| `OfficialSubmissionStatus` | Distinct semantic label with text+icon | Verified Submitted, Not submitted, Returned, Unknown; timestamp when known |
| `SubmissionCapabilityNotice` | Inline calm informative text, not alarming modal | Needs connection, Microsoft admin consent, Google add-on association, assignment unsupported |
| `AttachmentPicker` | One restrained dashed dropzone and accessible Choose file button | MIME/size and validation; file list, remove, retry |
| `AttachmentRow` | Filename + size + transfer state; no large file graphic | Cancel/remove before submit; clear selected vs uploaded |
| `SubmitConfirmation` | Focused dialog/sheet | Provider, assignment, selected filenames, irreversible official action, Cancel and Confirm |
| `TransferProgress` | Textual phase + progress when measurable | Uploading, Attaching, Submitting, Verifying; no fake percentages |
| `VerifiedReceipt` | Restrained success block, no celebration/confetti | Official provider state, provider timestamp/reference, View in LMS |
| `OpenInLMSFallback` | Primary action only when native submit not supported | Deep-link official provider; explanatory reason |
| `SyncFreshness` | Muted source/last checked line | No invented live data claims |

Do **not** render a green `Submitted` chip merely because a user pressed the button, selected a file, or QCU marked a task Done. If official state is unverified, show `Verifying submission` or `Check in original LMS`.

## 3. S05 Academic Item Detail layout (desktop)

Page hierarchy:
1. Quiet shell and breadcrumb/back; item title, course/code, actual provider and due information.
2. Instructions and relevant resource links with predictable typography.
3. **Personal progress** row, clearly marked as QCU Hub-managed.
4. **Official submission** sub-section, distinct from personal progress.
5. **If eligible**: single upload surface, attachment rows, one submit CTA with full provider name. **If not eligible**: one Open in provider action and concise explanation.
6. Verification/pending/failure/receipt block only in appropriate state; original-provider link remains visible.

Use compact content widths, separators, sensible white space; no massive nested cards or generic 'upload dashboard'. The source badge should not overpower the academic instructions.

### State examples

- **Google eligible:** `Google Classroom` / `Not submitted` / `Choose file` / `Submit to Google Classroom`; explicit confirmation.
- **Google missing association:** `Direct submission unavailable: this assignment has no QCU Hub add-on attachment.` + `Open in Google Classroom`.
- **Teams admin approval pending:** `Microsoft Teams connection needs school administrator approval for assignments.` + `Open in Microsoft Teams`.
- **Selected/attached only:** `File attached. Not submitted yet.` No green success treatment.
- **Verification pending:** `Checking the official status in [provider]…` Retain file names, disable duplicate submits, show recovery.
- **Verified submitted:** `Submitted to [provider]` + verified date/time and Open in provider.
- **Failed:** succinct safe error/reconnect/retry, do not lose attempt ID or show success.
- **Manual task:** QCU Personal task state; no faux LMS submission control.

## 4. Mobile S05 composition

Use same semantics and component language, not compressed desktop columns. Content scrolls vertically: back/title → instructions → due/source → personal progress → official submission → file list/choose → fixed or in-flow action as appropriate. For keyboard/file chooser, preserve safe bottom spacing. Confirmation is a compact accessible sheet or dialog; no new tab or permanent bottom Submit navigation. Touch targets and visual contrast must be sufficient without relying on blue/green color alone.

## 5. Shared screens updated

- **S02:** two-provider setup with truthful `Can read`, `Needs consent`, `Submit supported for eligible assignments` state. Never display Canvas as an active connector.
- **S03:** Next Up remains primary; optionally show tiny verified official statuses; avoid giant upload CTA. Week preview uses date distribution rather than the same tasks repeated.
- **S04:** personal vs provider status each has a distinct column/line and consistent labels; list/calendar mode unchanged.
- **S07:** resources and requirements link to S05; one source/identity.
- **S08:** official submission/return event only if verified; not on attempted uploads.
- **S09:** AI may describe existing status but cannot be given a submission affordance/tool.
- **S10:** provider- and account-specific consent/installation/read/sync states; last check time.
- **U01/U02:** canonical search/detail; personal tasks remain local only.

## 6. Design token status

Preserve v0.1's palette as **working candidates**, not final production values: light `#F8F9FB`, `#FFFFFF` surfaces, dark text `#18212F`, neutral `#647084`, Campus Blue `#275DAD`, quiet borders `#E7EAF0`. Use Inter/Geist-like typography and 4/8px spacing rhythm. No precise component sizes/hex values are approved until the paired Desktop/Mobile screenshots pass review.

Colors and statuses: restrained blue for primary actions/selected nav; semantic success **only** for verified provider outcome; warm caution for recoverable issues with labels, not full-screen error colors. Borders/shadows subtle. Accessible typography takes priority over empty whitespace.

## 7. Image-generation/reference update

Future S03 and S05 references must:
- Use **Google Classroom and Microsoft Teams**, not Canvas.
- Use one consistent fictional dataset across desktop/mobile and across screen family. Replace the legacy sample `Stacks and Queues Assessment — Canvas` with `Stacks and Queues Assessment — Microsoft Teams (demo)` **only if** keeping that same item; preferably introduce a coherent sample set documented in one shared fixture.
- Label `Demo workspace` when providers not connected.
- Represent Google's direct submission only on a mock **add-on-associated** assignment.
- Represent Teams submission only as a capability-demo case if Graph access is not real.
- Keep visual app screenshots original and not copy Google's or Microsoft's proprietary assets.

## 8. Approval criteria before Design System v1.0 freeze

- Same typography, spacing, neutrals, Campus Blue and task-row grammar on both form factors.
- S03 task first; This Week visually distinct; Latest Updates quiet.
- S05 has separate local and official statuses, uploaded ≠ submitted; exact provider-specific CTA.
- One valid state each for Google associated, Google unsupported, Teams approved, Teams blocked, and partial upload.
- Mobile no 5th tab; desktop no permanent assistant/chat column.
- Official success never appears without authorized provider confirmation.
- Design implements all v1.1 UX interactions; no feature invention.
- Source/freshness and Demo/Test environment are visible and honest.
