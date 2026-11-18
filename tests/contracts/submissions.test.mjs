import test from "node:test";
import assert from "node:assert/strict";
import { m1Capability, unverifiedPresentation } from "../../src/features/submissions/safety.ts";

const DEMO_CAPABILITIES = {
  "demo-net-101": {
    provider: "microsoft_teams",
    canSubmit: false,
    reason: "needs_admin_consent",
    acceptedMimeTypes: ["application/pdf", "application/x-pkt"],
    maxBytes: null,
    originalLmsUrl: "https://teams.microsoft.com",
  },
  "demo-im-201": {
    provider: "google_classroom",
    canSubmit: false,
    reason: "needs_addon_attachment",
    acceptedMimeTypes: [],
    maxBytes: null,
    originalLmsUrl: "https://classroom.google.com",
  },
  "demo-dsa-301": {
    provider: "microsoft_teams",
    canSubmit: false,
    reason: "needs_admin_consent",
    acceptedMimeTypes: ["application/pdf"],
    maxBytes: null,
    originalLmsUrl: "https://teams.microsoft.com",
  },
};

test("demo fixtures never authorize official submissions", () => {
  for (const capability of Object.values(DEMO_CAPABILITIES)) {
    assert.equal(capability.canSubmit, false, `${capability.provider} demo must fail closed`);
  }
});

test("unknown and supplied available capabilities stay disabled in M1", () => {
  assert.equal(m1Capability().canSubmit, false);
  assert.equal(m1Capability().reason, "unsupported");
  assert.equal(m1Capability({ ...DEMO_CAPABILITIES["demo-im-201"], canSubmit: true, reason: "available" }).canSubmit, false);
});

test("pending, failed and simulated operations cannot produce official receipts", () => {
  for (const stage of ["verification_pending", "failed", "unsupported"]) {
    const result = unverifiedPresentation({ mode: "live", stage });
    assert.equal(result.canShowOfficialReceipt, false);
    assert.equal(result.officialState, "unknown");
  }
  for (const stage of ["uploading", "attaching", "submitting", "verification_pending", "verified_submitted"]) {
    const result = unverifiedPresentation({ mode: "demo", stage });
    assert.equal(result.canShowOfficialReceipt, false);
    assert.match(result.label, /Simulation only/);
  }
});
