"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { safeReturnPath } from "@/lib/auth/redirect";
import { siteUrl } from "@/lib/auth/site-url";
import { readCredentials, signupIntent, validNewPassword, type AuthFormState } from "@/lib/auth/validation";

export async function signIn(_previous: AuthFormState, form: FormData): Promise<AuthFormState> {
  const input = readCredentials(form);
  if (!input.ok) return { status: "error", message: input.error };
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithPassword({ email: input.email, password: input.password });
    if (error) return { status: "error", message: "Sign-in failed. Check your email and password, and confirm your email if required." };
  } catch {
    return { status: "error", message: "Sign-in is unavailable. Check your connection and try again." };
  }
  revalidatePath("/", "layout");
  redirect(safeReturnPath(form.get("next")));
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
    if (error) return { status: "error", message: "Registration could not be completed. Try again later or sign in if you already have an account." };
    signedIn = !!data.session;
  } catch {
    return { status: "error", message: "Registration is unavailable. Check your connection and try again." };
  }
  if (signedIn) redirect("/connect");
  return { status: "success", message: "If registration is available for this email, check your inbox and confirm your email in this browser before signing in." };
}

export async function recoverPassword(_previous: AuthFormState, form: FormData): Promise<AuthFormState> {
  const email = form.get("email");
  if (typeof email !== "string" || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return { status: "error", message: "Enter a valid email address." };
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${siteUrl()}/auth/callback?next=/update-password` });
    if (error && error.status !== 400 && error.status !== 404) return { status: "error", message: "Recovery email is unavailable or rate limited. Try again later." };
  } catch {
    return { status: "error", message: "Recovery is unavailable. Check your connection and try again." };
  }
  return { status: "success", message: "If this account exists, a recovery link has been requested. Open it in this browser to choose a new password." };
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
