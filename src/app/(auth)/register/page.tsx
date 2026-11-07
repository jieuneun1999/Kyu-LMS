import { AuthFrame } from "@/components/auth/auth-frame";
import { AuthForm } from "@/components/auth/auth-form";

export default function RegisterPage() {
  return <AuthFrame title="Create your account" description="Start your student academic workspace"><AuthForm mode="register" /></AuthFrame>;
}
