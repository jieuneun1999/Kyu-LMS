import test from "node:test";
import assert from "node:assert/strict";
import { safeReturnPath, isStudentPath } from "../../src/lib/auth/redirect.ts";
import { readCredentials, validNewPassword } from "../../src/lib/auth/validation.ts";

test("only local student destinations are accepted", () => {
  assert.equal(safeReturnPath("/work/demo-im-201?from=home"), "/work/demo-im-201?from=home");
  for (const value of [null, "https://evil.invalid", "//evil.invalid", "/\\evil.invalid", "/%5cevil.invalid", "/auth/confirm", "/work/../../auth/callback", "/sign-in", "/work\n"]) {
    assert.equal(safeReturnPath(value), "/home", String(value));
  }
  assert.equal(isStudentPath("/courses/123"), true);
  assert.equal(isStudentPath("/courses-evil"), false);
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
