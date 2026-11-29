import Link from "next/link";
import { LoginForm } from "./login-form";
import { Logo } from "@/components/icons";
import { isConnectFlow, sanitizeNext, withNext } from "@/server/next-url.ts";

export const metadata = { title: "Sign in — Simulated Microsoft Teams" };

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
            <span className="brand-t"><strong>Simulated Microsoft Teams</strong><span>Kyu practice environment</span></span>
          </div>
          <div>
            <h1 style={{ fontSize: 20, fontWeight: 600 }}>{connect ? "Sign in to connect Kyu" : "Sign in"}</h1>
            <p className="sub">{connect ? "Use your Simulated Microsoft Teams student account. You return to Kyu after you allow access." : "Sign in with your Simulated Microsoft Teams student or teacher account."}</p>
          </div>
          <LoginForm next={safeNext} defaultEmail={email ?? ""} />
          <p className="sub" style={{ marginTop: 0 }}>
            {connect ? "New to Simulated Microsoft Teams?" : "New student?"} <Link className="link" href={withNext("/register", safeNext)}>{connect ? "Create an account" : "Create a student account"}</Link>
          </p>
          <span className="sim-label">Simulation Environment — not Microsoft Teams</span>
        </div>
      </main>
    </div>
  );
}
