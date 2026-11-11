import "server-only";
import { cookies } from "next/headers.js";
import { asService, one } from "./db.ts";
import { hashPassword, randomToken, sha256, verifyPassword } from "./crypto.ts";
import { publicUrl } from "./config.ts";

export const SESSION_COOKIE = "cb_session";
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export type Person = { id: string; email: string; role: "teacher" | "student"; displayName: string };

type PersonRow = { id: string; email: string; role: "teacher" | "student"; display_name: string; password_hash: string };

const toPerson = (r: PersonRow): Person => ({ id: r.id, email: r.email, role: r.role, displayName: r.display_name });

export async function authenticate(email: string, password: string): Promise<Person | null> {
  const row = await asService((tx) =>
    one<PersonRow>(tx, "select * from cb_people where email = $1", [email.trim().toLowerCase()]),
  );
  // Constant-ish work on unknown accounts so timing does not reveal which emails exist.
  if (!row) {
    await verifyPassword(password, "scrypt$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA");
    return null;
  }
  return (await verifyPassword(password, row.password_hash)) ? toPerson(row) : null;
}

export async function startSession(personId: string): Promise<void> {
  const token = randomToken();
  await asService((tx) =>
    tx.query("insert into cb_sessions (token_hash, person_id, expires_at) values ($1, $2, now() + make_interval(secs => $3))", [
      sha256(token),
      personId,
      SESSION_TTL_MS / 1000,
    ]),
  );
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: publicUrl().startsWith("https://"),
    path: "/",
    maxAge: SESSION_TTL_MS / 1000,
  });
}

export async function endSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await asService((tx) => tx.query("delete from cb_sessions where token_hash = $1", [sha256(token)]));
  jar.delete(SESSION_COOKIE);
}

export async function currentPerson(): Promise<Person | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const row = await asService((tx) =>
    one<PersonRow>(
      tx,
      `select p.* from cb_sessions s join cb_people p on p.id = s.person_id
        where s.token_hash = $1 and s.expires_at > now()`,
      [sha256(token)],
    ),
  );
  return row ? toPerson(row) : null;
}

export async function createPerson(input: { email: string; password: string; role: Person["role"]; displayName: string }) {
  const hash = await hashPassword(input.password);
  return asService((tx) =>
    one<{ id: string }>(
      tx,
      `insert into cb_people (email, password_hash, role, display_name) values ($1, $2, $3, $4)
       on conflict (email) do update set password_hash = excluded.password_hash, role = excluded.role, display_name = excluded.display_name
       returning id`,
      [input.email.toLowerCase(), hash, input.role, input.displayName],
    ),
  );
}
