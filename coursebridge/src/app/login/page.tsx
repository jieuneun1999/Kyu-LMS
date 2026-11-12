import { LoginForm } from "./login-form";
import { Logo } from "@/components/icons";

export const metadata = { title: "Sign in — CourseBridge (Simulation)" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; email?: string }> }) {
  const { next, email } = await searchParams;
  const localOrigin = "http://coursebridge.invalid";
  const target = typeof next === "string" && next.startsWith("/") ? URL.parse(next, localOrigin) : null;
  const safeNext = target?.origin === localOrigin && !target.pathname.startsWith("//")
    ? target.pathname + target.search + target.hash : "";
  return (
    <div className="app">
      <main className="auth" style={{ width: "100%" }}>
        <div className="card">
          <div className="brand">
            <span className="mark" aria-hidden="true"><Logo /></span>
            <span className="brand-t"><strong>CourseBridge</strong><span>Education Workspace</span></span>
          </div>
          <div>
            <h1 style={{ fontSize: 20, fontWeight: 600 }}>Sign in</h1>
            <p className="sub">Use a synthetic CourseBridge demo account.</p>
          </div>
          <LoginForm next={safeNext} defaultEmail={email ?? ""} />
          <span className="sim-label">Simulation Environment — not Microsoft Teams</span>
        </div>
      </main>
    </div>
  );
}
