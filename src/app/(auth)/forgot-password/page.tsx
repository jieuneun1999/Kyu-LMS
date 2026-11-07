import { AuthFrame } from "@/components/auth/auth-frame";
import { AuthForm } from "@/components/auth/auth-form";

export default function ForgotPasswordPage() {
  return <AuthFrame title="Reset your password" description="Request a recovery link for your student account"><AuthForm mode="recovery" /></AuthFrame>;
}
