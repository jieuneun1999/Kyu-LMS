import "server-only";
import { redirect } from "next/navigation";
import { currentPerson, type Person } from "./auth.ts";

/** Page guard: signed-in person of the given role, else the sign-in page. */
export async function requireRole(role: Person["role"], next: string): Promise<Person> {
  const person = await currentPerson();
  if (!person) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (person.role !== role) redirect(person.role === "teacher" ? "/teacher" : "/student");
  return person;
}

export const DEMO_ACCOUNTS = [
  { email: "teacher@coursebridge.test", label: "Teacher · Prof. Lea Navarro" },
  { email: "alex.reyes@coursebridge.test", label: "Student · Alex Reyes" },
  { email: "bea.santos@coursebridge.test", label: "Student · Bea Santos" },
] as const;

export const showDemoSwitch = () => process.env.NODE_ENV !== "production";
