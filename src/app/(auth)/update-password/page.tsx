import { AuthFrame } from "@/components/auth/auth-frame";
import { AuthForm } from "@/components/auth/auth-form";
import { requireStudent } from "@/server/auth/identity";

export default async function UpdatePasswordPage() {
  await requireStudent();
  return <AuthFrame title="Choose a new password" description="Save a new password, then sign in again." pose="shy"><AuthForm mode="update-password" /></AuthFrame>;
}
