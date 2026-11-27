import { AuthFrame } from "@/components/auth/auth-frame";
import { AuthForm } from "@/components/auth/auth-form";

export default function ForgotPasswordPage() {
  return <AuthFrame title="Reset your password" description="We will email you a link to choose a new one." pose="thinking"><AuthForm mode="recovery" /></AuthFrame>;
}
