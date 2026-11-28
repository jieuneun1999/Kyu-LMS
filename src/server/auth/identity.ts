import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const authenticatedStudent = cache(async () => {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user || user.app_metadata.coursebridge_storage === true) return null;
  const { data: profile } = await supabase.from("profiles").select("full_name, timezone, onboarding_completed").eq("user_id", user.id).maybeSingle();
  const metadataName = typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name.trim() : "";
  const fullName = profile?.full_name.trim() || metadataName || user.email?.split("@")[0] || "Student";
  const parts = fullName.split(/\s+/).filter(Boolean);
  return {
    id: user.id,
    email: user.email ?? "",
    fullName,
    firstName: parts[0] ?? "Student",
    initials: parts.map((part) => part[0]).slice(0, 2).join("").toUpperCase() || "S",
    timezone: profile?.timezone ?? "Asia/Manila",
    teachingRequested: user.user_metadata?.signup_intent === "teacher",
  };
});

export async function requireStudent() {
  const student = await authenticatedStudent();
  if (!student) redirect("/sign-in");
  return student;
}
