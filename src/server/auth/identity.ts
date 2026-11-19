import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const authenticatedStudent = cache(async () => {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user || user.app_metadata.coursebridge_storage === true) return null;
  const { data: profile } = await supabase.from("profiles").select("full_name, timezone, onboarding_completed").eq("user_id", user.id).maybeSingle();
  const fullName = profile?.full_name.trim() || user.email?.split("@")[0] || "Student";
  return {
    id: user.id,
    email: user.email ?? "",
    fullName,
    firstName: fullName.split(/\s+/)[0],
    initials: fullName.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase(),
    timezone: profile?.timezone ?? "Asia/Manila",
    teachingRequested: user.user_metadata?.signup_intent === "teacher",
  };
});

export async function requireStudent() {
  const student = await authenticatedStudent();
  if (!student) redirect("/sign-in");
  return student;
}
