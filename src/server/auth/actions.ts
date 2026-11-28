"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { safeReturnPath } from "@/lib/auth/redirect";
import { siteUrl } from "@/lib/auth/site-url";
import { readCredentials, signupIntent, validNewPassword, type AuthFormState } from "@/lib/auth/validation";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESEND_COOLDOWN_MS = 60_000;
const resendCooldowns = new Map<string, number>();

type AuthLikeError = { status?: number; code?: string; message?: string };

function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 254 || !EMAIL_PATTERN.test(trimmed)) return null;
  return trimmed.toLowerCase();
}

function isRateLimitError(error: AuthLikeError): boolean {
  const code = (error.code ?? "").toLowerCase();
  const message = (error.message ?? "").toLowerCase();
  return error.status === 429 || code.includes("rate_limit") || message.includes("rate limit");
}

function isEmailDeliveryError(error: AuthLikeError): boolean {
  const code = (error.code ?? "").toLowerCase();
  const message = (error.message ?? "").toLowerCase();
  return (
    (typeof error.status === "number" && error.status >= 500) ||
    code === "unexpected_failure" ||
    /smtp|mail|sending.*email|confirmation email|email.*send/.test(message)
  );
}

function checkAndRecordResendCooldown(email: string, now = Date.now()): boolean {
  const last = resendCooldowns.get(email);
  if (last !== undefined && now - last < RESEND_COOLDOWN_MS) return false;
  if (resendCooldowns.size >= 500) {
    for (const [key, timestamp] of resendCooldowns) {
      if (now - timestamp >= RESEND_COOLDOWN_MS || resendCooldowns.size >= 500) {
        resendCooldowns.delete(key);
        if (resendCooldowns.size < 450) break;
      }
    }
  }
  resendCooldowns.set(email, now);
  return true;
}

export async function signIn(_previous: AuthFormState, form: FormData): Promise<AuthFormState> {
  const input = readCredentials(form);
  if (!input.ok) return { status: "error", message: input.error };
  const rawNext = form.get("next");
  let destination = safeReturnPath(rawNext);
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword({ email: input.email, password: input.password });
    if (error?.code === "email_not_confirmed") {
      return { status: "error", message: "Confirm your email before signing in.", unconfirmedEmail: input.email };
    }
    if (error) return { status: "error", message: "Sign-in failed. Check your email and password, and confirm your email if required." };
    if ((!rawNext || typeof rawNext !== "string" || !rawNext.trim()) && data.user) {
      const uid = data.user.id;
      const [{ data: memberships }, { data: courses }] = await Promise.all([
        supabase.from("lecture_memberships").select("course_id").eq("user_id", uid).eq("role", "instructor").is("revoked_at", null),
        supabase.from("courses").select("id, classroom_role, stale").eq("user_id", uid),
      ]);
      const hasInstructor = (memberships?.length ?? 0) > 0;
      const hasTeacherCourse = hasInstructor || (courses ?? []).some(c => c.classroom_role === "teacher" && !c.stale);
      const hasStudentCourse = (courses ?? []).some(c => c.classroom_role !== "teacher" && !c.stale);
      const teachingRequested = data.user.user_metadata?.signup_intent === "teacher";
      if (hasTeacherCourse && (!hasStudentCourse || teachingRequested)) {
        destination = "/teacher";
      }
    }
  } catch {
    return { status: "error", message: "Sign-in is unavailable. Check your connection and try again." };
  }
  revalidatePath("/", "layout");
  redirect(destination);
}

export async function register(_previous: AuthFormState, form: FormData): Promise<AuthFormState> {
  const input = readCredentials(form);
  if (!input.ok) return { status: "error", message: input.error };
  if (!validNewPassword(input.password)) return { status: "error", message: "Use a password between 12 and 128 characters." };
  const fullName = form.get("full_name");
  if (typeof fullName !== "string" || !fullName.trim() || fullName.trim().length > 100) return { status: "error", message: "Enter your name, up to 100 characters." };
  const intent = signupIntent(form.get("signup_intent"));
  if (!intent) return { status: "error", message: "Choose Student or Teacher." };
  let signedIn = false;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signUp({
      email: input.email,
      password: input.password,
      options: { data: { full_name: fullName.trim(), signup_intent: intent }, emailRedirectTo: `${siteUrl()}/auth/callback?next=/connect` },
    });
    if (error) {
      if (isRateLimitError(error)) {
        return { status: "error", message: "Too many confirmation emails were requested. Wait a minute before trying again." };
      }
      if (isEmailDeliveryError(error)) {
        return { status: "error", message: "Your account could not be verified because confirmation email delivery is currently unavailable. Please try again later." };
      }
      return { status: "error", message: "Registration could not be completed. Try again later or sign in if you already have an account." };
    }
    if (!data.user) {
      return { status: "error", message: "Registration could not be verified. Please try again later." };
    }
    signedIn = !!data.session;
  } catch {
    return { status: "error", message: "Registration is unavailable. Check your connection and try again." };
  }
  if (signedIn) redirect("/connect");
  return { status: "success", confirmationEmail: input.email, message: "If registration is available for this email, check your inbox for a confirmation link before signing in. If it does not arrive, request a new confirmation email." };
}

export async function resendConfirmation(_previous: AuthFormState, form: FormData): Promise<AuthFormState> {
  const email = normalizeEmail(form.get("email"));
  if (!email) return { status: "error", message: "Enter a valid email address." };
  if (!checkAndRecordResendCooldown(email)) {
    return { status: "error", message: "Please wait a minute before requesting another confirmation email." };
  }
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: `${siteUrl()}/auth/callback?next=/connect` },
    });
    if (error) {
      if (isRateLimitError(error)) {
        return { status: "error", message: "Please wait a minute before requesting another confirmation email." };
      }
      if (isEmailDeliveryError(error)) {
        return { status: "error", message: "Confirmation email delivery is currently unavailable. Try again later." };
      }
    }
  } catch {
    return { status: "error", message: "Confirmation resend is unavailable. Check your connection and try again." };
  }
  return { status: "success", message: "If an unconfirmed account exists for this email, a new confirmation link has been sent." };
}

export async function recoverPassword(_previous: AuthFormState, form: FormData): Promise<AuthFormState> {
  const email = normalizeEmail(form.get("email"));
  if (!email) return { status: "error", message: "Enter a valid email address." };
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${siteUrl()}/auth/callback?next=/update-password` });
    if (error) {
      if (isRateLimitError(error)) {
        return { status: "error", message: "Recovery email is rate limited. Wait a minute and try again." };
      }
      if (isEmailDeliveryError(error)) {
        return { status: "error", message: "Recovery email delivery is currently unavailable. Try again later." };
      }
      if (error.status !== 400 && error.status !== 404) {
        return { status: "error", message: "Recovery email is unavailable or rate limited. Try again later." };
      }
    }
  } catch {
    return { status: "error", message: "Recovery is unavailable. Check your connection and try again." };
  }
  return { status: "success", message: "If this account exists, a recovery link has been requested. Open it to choose a new password." };
}

export async function updatePassword(_previous: AuthFormState, form: FormData): Promise<AuthFormState> {
  const password = form.get("password");
  if (!validNewPassword(password)) return { status: "error", message: "Use a password between 12 and 128 characters." };
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return { status: "error", message: "Your recovery session expired. Request a new recovery link." };
    const { error } = await supabase.auth.updateUser({ password });
    if (error) return { status: "error", message: "Your password could not be changed. Request a fresh recovery link and use a different password." };
    await supabase.auth.signOut({ scope: "local" });
  } catch {
    return { status: "error", message: "Password update is unavailable. Check your connection and try again." };
  }
  revalidatePath("/", "layout");
  redirect("/sign-in?password_updated=1");
}

export async function signOut(): Promise<AuthFormState> {
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) return { status: "error", message: "Sign-out could not finish. Check your connection and try again." };
  } catch {
    return { status: "error", message: "Sign-out is unavailable. Try again." };
  }
  revalidatePath("/", "layout");
  redirect("/sign-in");
}
