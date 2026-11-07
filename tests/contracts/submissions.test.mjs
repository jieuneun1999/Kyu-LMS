import test from "node:test";
import assert from "node:assert/strict";
import { DEMO_CAPABILITIES } from "../../src/features/submissions/mock-data.ts";
import { m1Capability, unverifiedPresentation } from "../../src/features/submissions/safety.ts";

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
