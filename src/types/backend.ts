import type { Database } from "./database";

export type ProfileRecord = Database["public"]["Tables"]["profiles"]["Row"];
export type ConnectionRecord = Database["public"]["Tables"]["connected_accounts"]["Row"];
export type CourseRecord = Database["public"]["Tables"]["courses"]["Row"];
export type AcademicRecord = Database["public"]["Tables"]["academic_items"]["Row"];
export type PersonalTaskStateRecord = Database["public"]["Tables"]["personal_task_states"]["Row"];
export type DataProvenance = { mode: "demo"; syncedAt: null } | { mode: "live"; syncedAt: string | null };
