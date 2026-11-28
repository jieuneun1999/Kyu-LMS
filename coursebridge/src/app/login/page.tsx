import Link from "next/link";
import { LoginForm } from "./login-form";
import { Logo } from "@/components/icons";
import { isConnectFlow, sanitizeNext, withNext } from "@/server/next-url.ts";

export const metadata = { title: "Sign in — CourseBridge (Simulation)" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; email?: string }> }) {
  const { next, email } = await searchParams;
  const safeNext = sanitizeNext(next);
  const connect = isConnectFlow(safeNext);
  return (
    <div className="app">
      <main className="auth" style={{ width: "100%" }}>
        <div className="card">
          <div className="brand">
            <span className="mark" aria-hidden="true"><Logo /></span>
            <span className="brand-t"><strong>CourseBridge</strong><span>Education Workspace</span></span>
          </div>
          <div>
            <h1 style={{ fontSize: 20, fontWeight: 600 }}>{connect ? "Sign in to connect Kyu" : "Sign in"}</h1>
            <p className="sub">{connect ? "Use your CourseBridge student account. You return to Kyu after you allow access." : "Sign in with your CourseBridge student or teacher account."}</p>
          </div>
          <LoginForm next={safeNext} defaultEmail={email ?? ""} />
          <p className="sub" style={{ marginTop: 0 }}>
            {connect ? "New to CourseBridge?" : "New student?"} <Link className="link" href={withNext("/register", safeNext)}>{connect ? "Create an account" : "Create a student account"}</Link>
          </p>
          <span className="sim-label">Simulation Environment — not Microsoft Teams</span>
        </div>
      </main>
    </div>
  );
}
