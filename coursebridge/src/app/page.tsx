import { redirect } from "next/navigation";
import { currentPerson } from "@/server/auth.ts";

export default async function Home() {
  const person = await currentPerson();
  redirect(!person ? "/login" : person.role === "teacher" ? "/teacher" : "/student");
}
