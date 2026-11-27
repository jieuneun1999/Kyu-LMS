import { redirect } from "next/navigation";
import { AuthFrame } from "@/components/auth/auth-frame";
import { AuthForm } from "@/components/auth/auth-form";
import { authenticatedStudent } from "@/server/auth/identity";
import { safeReturnPath } from "@/lib/auth/redirect";

export default async function SignInPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const next = safeReturnPath(params.next);
  if (await authenticatedStudent()) redirect(next);
  const notice = params.auth_error
    ? "This email link is invalid, expired, or was opened in another browser. Request a fresh link and open it in the browser where you started."
    : params.password_updated ? "Your password was updated. Sign in with your new password." : undefined;
  return <AuthFrame intro description="Use your school account to open your workspace."><AuthForm mode="sign-in" next={next} notice={notice} /></AuthFrame>;
}
