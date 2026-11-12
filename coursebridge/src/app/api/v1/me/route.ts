import { okProvider, studentRoute } from "@/server/api.ts";
import { asService, one } from "@/server/db.ts";

export const GET = studentRoute<object>("coursework.read", async (_req, ctx) => {
  const me = await asService((tx) => one<{ id: string; display_name: string; email: string }>(tx, "select id, display_name, email from cb_people where id = $1", [ctx.studentId]));
  return okProvider({ student: { id: me!.id, displayName: me!.display_name, email: me!.email }, scopes: [...ctx.scopes].sort() });
});
