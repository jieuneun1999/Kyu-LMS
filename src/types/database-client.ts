import type { LectureFunctions, LectureTables } from "@/types/lecture-database";
import type { Database as GeneratedDatabase } from "./database";
import type { Json } from "./database";
import type { GoogleSubmissionState } from "@/features/submissions/google-pilot";

type Functions = GeneratedDatabase["public"]["Functions"];
type TaskWrites = "m2_create_personal_task" | "m2_update_personal_task" | "m2_validate_task";
// Postgres accepts NULL for these optional fields; its type generator marks all RPC args non-null.
type NullableTaskWrites = {
  [K in TaskWrites]: Omit<Functions[K], "Args"> & {
    Args: { [A in keyof Functions[K]["Args"]]: A extends "p_course_id" | "p_due_date" ? Functions[K]["Args"][A] | null : Functions[K]["Args"][A] }
  }
};
type Tables = GeneratedDatabase["public"]["Tables"];
type Extended<T extends { Row: object; Insert: object; Update: object }, F> = Omit<T,"Row"|"Insert"|"Update"> & { Row: T["Row"] & F; Insert: T["Insert"] & Partial<F>; Update: T["Update"] & Partial<F> };
type SyncRecord = { provider_metadata: Json; synced_at: string | null; stale: boolean };
// Forward migration contracts for the Google Classroom integration.
type GoogleTables = {
  connected_accounts: Extended<Tables["connected_accounts"],{ sync_state: string; last_sync_error: string|null; last_attempt_at: string|null }>;
  academic_items: Extended<Tables["academic_items"],SyncRecord>;
  courses: Extended<Tables["courses"],SyncRecord>;
  personal_task_states: Extended<Tables["personal_task_states"],{progress_version:number}>;
  provider_submissions: Extended<Tables["provider_submissions"],{google_state:GoogleSubmissionState|null}>;
};
export type Database = Omit<GeneratedDatabase,"public"> & {
  public: Omit<GeneratedDatabase["public"],"Functions"|"Tables"> & {
    Tables: Omit<Tables,keyof GoogleTables> & GoogleTables & LectureTables;
    Functions: Omit<Functions,TaskWrites> & NullableTaskWrites & LectureFunctions & {
      m3a_academic_snapshot: {Args: Record<never,never>;Returns:Json};
      m3a_set_provider_progress: {Args:{p_item_id:string;p_version:number;p_progress:string};Returns:Json};
      m2_add_personal_task_attachment: {
        Args: {
          p_item_id: string;
          p_request_id: string;
          p_file_name: string;
          p_mime_type: string;
          p_size_bytes: number;
          p_content_base64: string;
        };
        Returns: Json;
      };
      m2_get_personal_task_attachment: {
        Args: { p_item_id: string; p_attachment_id: string };
        Returns: Json;
      };
      m2_delete_personal_task_attachment: {
        Args: { p_item_id: string; p_attachment_id: string };
        Returns: Json;
      };
    }
  }
};
