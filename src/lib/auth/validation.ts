export type AuthFormState =
  | { status: "idle" }
  | { status: "error"; message: string; unconfirmedEmail?: string }
  | { status: "success"; message: string; confirmationEmail?: string };

export function readCredentials(form: FormData) {
  const email = form.get("email");
  const password = form.get("password");
  if (typeof email !== "string" || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return { ok: false, error: "Enter a valid email address." } as const;
  }
  if (typeof password !== "string" || password.length < 1 || password.length > 128) {
    return { ok: false, error: "Enter your password, up to 128 characters." } as const;
  }
  return { ok: true, email: email.trim(), password } as const;
}

export function validNewPassword(value: unknown): value is string {
  return typeof value === "string" && value.length >= 12 && value.length <= 128;
}

export function signupIntent(value: FormDataEntryValue | null): "student" | "teacher" | null {
  if (value === null || value === "student") return "student";
  return value === "teacher" ? "teacher" : null;
}
