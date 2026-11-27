import test from "node:test";
import assert from "node:assert/strict";
import { safeReturnPath, isStudentPath } from "../../src/lib/auth/redirect.ts";
import { resolveRedirectOrigin, safeNextPath, siteUrl } from "../../src/lib/auth/site-url.ts";
import { readCredentials, validNewPassword } from "../../src/lib/auth/validation.ts";
import { resendConfirmation } from "../../src/server/auth/actions.ts";

test("only local student destinations are accepted", () => {
  assert.equal(safeReturnPath("/work/demo-im-201?from=home"), "/work/demo-im-201?from=home");
  assert.equal(safeNextPath("/update-password"), "/update-password");
  assert.equal(safeNextPath("/connect?step=1"), "/connect?step=1");
  for (const value of [null, "https://evil.invalid", "//evil.invalid", "/\\evil.invalid", "/%5cevil.invalid", "/auth/confirm", "/work/../../auth/callback", "/sign-in", "/work\n"]) {
    assert.equal(safeReturnPath(value), "/home", String(value));
    assert.equal(safeNextPath(value), "/home", String(value));
  }
  assert.equal(isStudentPath("/courses/123"), true);
  assert.equal(isStudentPath("/courses-evil"), false);
});

test("redirect origin honors NEXT_PUBLIC_SITE_URL and rejects mismatched proxy hosts", () => {
  const previous = process.env.NEXT_PUBLIC_SITE_URL;
  try {
    process.env.NEXT_PUBLIC_SITE_URL = "https://kyu.example.edu/subpath";
    assert.equal(siteUrl(), "https://kyu.example.edu");
    assert.equal(
      resolveRedirectOrigin(new Request("http://127.0.0.1:3444/auth/confirm", {
        headers: { "x-forwarded-host": "kyu.example.edu", "x-forwarded-proto": "https" },
      })),
      "https://kyu.example.edu",
    );
    assert.equal(
      resolveRedirectOrigin(new Request("http://127.0.0.1:3444/auth/confirm", {
        headers: { "x-forwarded-host": "evil.invalid", "x-forwarded-proto": "https" },
      })),
      "https://kyu.example.edu",
    );
  } finally {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = previous;
  }
});

test("credentials are validated on the server boundary without changing passwords", () => {
  const form = new FormData();
  form.set("email", " student@example.invalid ");
  form.set("password", "  meaningful password  ");
  assert.deepEqual(readCredentials(form), { ok: true, email: "student@example.invalid", password: "  meaningful password  " });
  form.set("email", "bad");
  assert.ok(readCredentials(form).error);
  form.set("email", "student@example.invalid");
  form.set("password", new Blob(["invalid"]));
  assert.ok(readCredentials(form).error);
  assert.equal(validNewPassword("short"), false);
  assert.equal(validNewPassword("x".repeat(129)), false);
  assert.equal(validNewPassword("a safe long password"), true);
});

test("resendConfirmation validates email and enforces per-address cooldown", async () => {
  const badForm = new FormData();
  badForm.set("email", "not-an-email");
  const invalid = await resendConfirmation({ status: "idle" }, badForm);
  assert.equal(invalid.status, "error");
  assert.match(invalid.message, /valid email/i);

  const form = new FormData();
  form.set("email", "fresh.student@example.invalid");
  const first = await resendConfirmation({ status: "idle" }, form);
  assert.equal(first.status, "error");
  const second = await resendConfirmation({ status: "idle" }, form);
  assert.equal(second.status, "error");
  assert.match(second.message, /wait a minute/i);
});
