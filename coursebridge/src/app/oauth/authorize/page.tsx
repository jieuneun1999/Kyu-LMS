import { redirect } from "next/navigation";
import { Logo } from "@/components/icons";
import { currentPerson } from "@/server/auth.ts";
import { redirectWith, validateAuthorize } from "@/server/oauth.ts";

export const metadata = { title: "Connect to CourseBridge (Simulation)" };

const SCOPE_TEXT: Record<string, string> = {
  "coursework.read": "See your enrolled classes, published assignments, announcements and your submission status",
  "materials.read": "Download course materials from your classes",
  "submissions.write": "Turn in files to CourseBridge assignments on your behalf, only when you confirm each one",
};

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
  const person = await currentPerson();
  if (!person) redirect(`/login?next=${encodeURIComponent(`/oauth/authorize?${q}`)}`);
  if (person.role !== "student") {
    return (
      <div className="app"><main className="auth" style={{ width: "100%" }}><div className="card">
        <h1 style={{ fontSize: 20, fontWeight: 600 }}>Student account required</h1>
        <p className="sub">Only students can connect CourseBridge to Kyu. Sign out and sign in as a student.</p>
      </div></main></div>
    );
  }
  return (
    <div className="app">
      <main className="auth" style={{ width: "100%" }}>
        <form className="card" method="post" action="/oauth/authorize/decision">
          <div className="brand"><span className="mark" aria-hidden="true"><Logo /></span><span className="brand-t"><strong>CourseBridge</strong><span>Education Workspace</span></span></div>
          <div>
            <h1 style={{ fontSize: 20, fontWeight: 600 }}>Connect {v.clientName}?</h1>
            <p className="sub">Signed in as {person.displayName}. {v.clientName} will be able to:</p>
          </div>
          <ul className="consent-scopes">
            {v.scope.split(" ").map((s) => <li key={s}><span className="badge b-brand" style={{ flex: "none" }}>{s}</span><span>{SCOPE_TEXT[s]}</span></li>)}
          </ul>
          <div className="note">CourseBridge is a simulated LMS for the Kyu capstone demo. It is not Microsoft Teams and grants no Microsoft or school-account access.</div>
          {Object.entries({ client_id: v.clientId, redirect_uri: v.redirectUri, scope: v.scope, state: v.state, code_challenge: v.codeChallenge, response_type: "code", code_challenge_method: "S256" })
            .map(([k, val]) => <input key={k} type="hidden" name={k} value={val} />)}
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <button className="btn" name="decision" value="deny">Cancel</button>
            <button className="btn btn-primary" name="decision" value="allow">Allow</button>
          </div>
          <span className="sim-label">Simulation Environment</span>
        </form>
      </main>
    </div>
  );
}
