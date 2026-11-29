import Link from "next/link";
import { Logo } from "@/components/icons";
import { isConnectFlow, sanitizeNext, withNext } from "@/server/next-url.ts";
import { RegisterForm } from "./register-form";

export const metadata = { title: "Create student account — Simulated Microsoft Teams" };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string; email?: string }> }) {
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
            <h1 style={{ fontSize: 20, fontWeight: 600 }}>{connect ? "Create an account to connect Kyu" : "Create student account"}</h1>
            <p className="sub">{connect ? "A separate Simulated Microsoft Teams student account with its own password. You return to Kyu after you allow access." : "Sign up as a student to join classes and connect Kyu."}</p>
          </div>
          <RegisterForm next={safeNext} defaultEmail={email ?? ""} />
          <p className="sub" style={{ marginTop: 0 }}>
            Already have an account? <Link className="link" href={withNext("/login", safeNext)}>Sign in</Link>
          </p>
          <span className="sim-label">Simulation Environment — not Microsoft Teams</span>
        </div>
      </main>
    </div>
  );
}
