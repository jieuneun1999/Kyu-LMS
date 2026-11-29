import { redirect } from "next/navigation";
import { Logo } from "@/components/icons";
import { currentPerson } from "@/server/auth.ts";
import { redirectWith, validateAuthorize } from "@/server/oauth.ts";
import { SwitchAccount } from "./switch-account";

export const metadata = { title: "Connect to Simulated Microsoft Teams" };

const SCOPE_TEXT: Record<string, string> = {
  "coursework.read": "Sync your classes, assignments, announcements and submission status",
  "materials.read": "Open the course materials in your classes",
  "submissions.write": "Turn in a file for you, only when you confirm it in Kyu",
  "enrollments.write": "Join a class for you, only when you enter its code in Kyu",
};

const Brand = () => (
  <div className="brand"><span className="mark" aria-hidden="true"><Logo /></span><span className="brand-t"><strong>Simulated Microsoft Teams</strong><span>Kyu practice environment</span></span></div>
);

export default async function Authorize({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const raw = await searchParams;
  const q = new URLSearchParams(raw);
  const v = await validateAuthorize(q);
  if ("error" in v) {
    if (v.redirect) redirect(redirectWith(q.get("redirect_uri")!, { error: v.error, state: q.get("state") ?? "" }));
    return (
      <div className="app"><main className="auth" style={{ width: "100%" }}><div className="card">
        <h1 style={{ fontSize: 20, fontWeight: 600 }}>Cannot connect</h1>
        <div className="form-err" role="alert">{v.description}</div>
      </div></main></div>
    );
  }
  const here = `/oauth/authorize?${q}`;
  const person = await currentPerson();
  if (!person) redirect(`${q.get("prompt") === "create" ? "/register" : "/login"}?next=${encodeURIComponent(here)}`);
  if (person.role !== "student") {
    return (
      <div className="app"><main className="auth" style={{ width: "100%" }}><div className="card">
        <Brand />
        <h1 style={{ fontSize: 20, fontWeight: 600 }}>Student account required</h1>
        <p className="sub">You are signed in as {person.displayName}, a teacher account. Only student accounts can connect to {v.clientName}.</p>
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", alignItems: "center" }}>
          <SwitchAccount next={here} create={q.get("prompt") === "create"} label={q.get("prompt") === "create" ? "Create a student account" : "Sign in as a student"} />
        </div>
      </div></main></div>
    );
  }
  return (
    <div className="app">
      <main className="auth" style={{ width: "100%" }}>
        <form className="card" method="post" action="/oauth/authorize/decision">
          <Brand />
          <div>
            <h1 style={{ fontSize: 20, fontWeight: 600 }}>Allow {v.clientName} to use your Simulated Microsoft Teams account?</h1>
            <p className="sub" style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "baseline" }}>
              <span>Connecting <strong style={{ color: "var(--ink)" }}>{person.displayName}</strong> ({person.email}).</span>
              <SwitchAccount next={here} create={q.get("prompt") === "create"} label="Not you? Switch account" />
            </p>
          </div>
          <ul className="consent-scopes" aria-label={`${v.clientName} will be able to`}>
            {v.scope.split(" ").map((s) => <li key={s}><span aria-hidden="true" style={{ color: "var(--ok-fg)", flex: "none" }}>✓</span><span>{SCOPE_TEXT[s] ?? s}</span></li>)}
          </ul>
          <div className="note">Simulated Microsoft Teams is a personalized environment built for Kyu to replicate the Microsoft Teams class experience. It is not Microsoft’s service and gives no Microsoft or school-account access.</div>
          {Object.entries({ client_id: v.clientId, redirect_uri: v.redirectUri, scope: v.scope, state: v.state, code_challenge: v.codeChallenge, response_type: "code", code_challenge_method: "S256" })
            .map(([k, val]) => <input key={k} type="hidden" name={k} value={val} />)}
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <button className="btn" name="decision" value="deny">Cancel</button>
            <button className="btn btn-primary" name="decision" value="allow">Allow and return to Kyu</button>
          </div>
          <span className="sim-label">Simulation Environment</span>
        </form>
      </main>
    </div>
  );
}
