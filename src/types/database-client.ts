import type { Database as GeneratedDatabase } from "./database";

type Functions = GeneratedDatabase["public"]["Functions"];
type TaskWrites = "m2_create_personal_task" | "m2_update_personal_task" | "m2_validate_task";
// Postgres accepts NULL for these optional fields; its type generator marks all RPC args non-null.
type NullableTaskWrites = {
  [K in TaskWrites]: Omit<Functions[K], "Args"> & {
    Args: { [A in keyof Functions[K]["Args"]]: A extends "p_course_id" | "p_due_date" ? Functions[K]["Args"][A] | null : Functions[K]["Args"][A] }
  }
};
export type Database = Omit<GeneratedDatabase,"public"> & {
  public: Omit<GeneratedDatabase["public"],"Functions"> & {
    Functions: Omit<Functions,TaskWrites> & NullableTaskWrites
  }
};
