import { AuthFrame } from "@/components/auth/auth-frame";
import { AuthForm } from "@/components/auth/auth-form";

export default function RegisterPage() {
  return <AuthFrame title="Create your account" description="Set up your Kyu workspace in a minute." pose="wave"><AuthForm mode="register" /></AuthFrame>;
}
