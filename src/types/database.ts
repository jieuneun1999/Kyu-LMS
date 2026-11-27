export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      academic_items: {
        Row: {
          attachments: Json
          connected_account_id: string | null
          course_id: string | null
          created_at: string
          description: string
          due_at: string | null
          external_id: string | null
          external_post_id: string | null
          id: string
          max_points: number | null
          personal_request_hash: string | null
          personal_request_id: string | null
          personal_version: number
          provider: string
          provider_updated_at: string | null
          source_url: string | null
          subtype: string | null
          title: string
          topic_id: string | null
          type: string
          updated_at: string
          user_id: string
        }
        Insert: {
          attachments?: Json
          connected_account_id?: string | null
          course_id?: string | null
          created_at?: string
          description?: string
          due_at?: string | null
          external_id?: string | null
          external_post_id?: string | null
          id?: string
          max_points?: number | null
          personal_request_hash?: string | null
          personal_request_id?: string | null
          personal_version?: number
          provider: string
          provider_updated_at?: string | null
          source_url?: string | null
          subtype?: string | null
          title: string
          topic_id?: string | null
          type: string
          updated_at?: string
          user_id: string
        }
        Update: {
          attachments?: Json
          connected_account_id?: string | null
          course_id?: string | null
          created_at?: string
          description?: string
          due_at?: string | null
          external_id?: string | null
          external_post_id?: string | null
          id?: string
          max_points?: number | null
          personal_request_hash?: string | null
          personal_request_id?: string | null
          personal_version?: number
          provider?: string
          provider_updated_at?: string | null
          source_url?: string | null
          subtype?: string | null
          title?: string
          topic_id?: string | null
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academic_items_connected_account_id_user_id_provider_fkey"
            columns: ["connected_account_id", "user_id", "provider"]
            isOneToOne: false
            referencedRelation: "connected_accounts"
            referencedColumns: ["id", "user_id", "provider"]
          },
          {
            foreignKeyName: "academic_items_course_id_user_id_fkey"
            columns: ["course_id", "user_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "academic_items_course_id_user_id_provider_connected_accoun_fkey"
            columns: [
              "course_id",
              "user_id",
              "provider",
              "connected_account_id",
            ]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: [
              "id",
              "user_id",
              "provider",
              "connected_account_id",
            ]
          },
          {
            foreignKeyName: "academic_items_course_id_user_id_provider_fkey"
            columns: ["course_id", "user_id", "provider"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id", "user_id", "provider"]
          },
          {
            foreignKeyName: "academic_items_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      activity_events: {
        Row: {
          created_at: string
          id: string
          item_id: string | null
          kind: string
          summary: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          item_id?: string | null
          kind: string
          summary: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          item_id?: string | null
          kind?: string
          summary?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_events_item_id_user_id_fkey"
            columns: ["item_id", "user_id"]
            isOneToOne: false
            referencedRelation: "academic_items"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "activity_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      connected_accounts: {
        Row: {
          connection_status: string
          consecutive_failures: number
          created_at: string
          display_name: string | null
          environment: string
          id: string
          last_sync_at: string | null
          last_sync_trigger: string | null
          next_sync_at: string | null
          provider: string
          provider_user_id: string
          scopes: string[]
          sync_watermark: Json
          user_id: string
        }
        Insert: {
          connection_status?: string
          consecutive_failures?: number
          created_at?: string
          display_name?: string | null
          environment?: string
          id?: string
          last_sync_at?: string | null
          last_sync_trigger?: string | null
          next_sync_at?: string | null
          provider: string
          provider_user_id: string
          scopes?: string[]
          sync_watermark?: Json
          user_id: string
        }
        Update: {
          connection_status?: string
          consecutive_failures?: number
          created_at?: string
          display_name?: string | null
          environment?: string
          id?: string
          last_sync_at?: string | null
          last_sync_trigger?: string | null
          next_sync_at?: string | null
          provider?: string
          provider_user_id?: string
          scopes?: string[]
          sync_watermark?: Json
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "connected_accounts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      course_sync_families: {
        Row: {
          connected_account_id: string
          course_id: string
          error_code: string | null
          family: string
          status: string
          synced_at: string | null
          user_id: string
        }
        Insert: {
          connected_account_id: string
          course_id: string
          error_code?: string | null
          family: string
          status: string
          synced_at?: string | null
          user_id: string
        }
        Update: {
          connected_account_id?: string
          course_id?: string
          error_code?: string | null
          family?: string
          status?: string
          synced_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_sync_families_course_id_user_id_fkey"
            columns: ["course_id", "user_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      course_topics: {
        Row: {
          connected_account_id: string
          course_id: string
          created_at: string
          external_topic_id: string
          id: string
          name: string
          provider: string
          provider_metadata: Json
          provider_updated_at: string | null
          stale: boolean
          synced_at: string | null
          user_id: string
        }
        Insert: {
          connected_account_id: string
          course_id: string
          created_at?: string
          external_topic_id: string
          id?: string
          name: string
          provider: string
          provider_metadata?: Json
          provider_updated_at?: string | null
          stale?: boolean
          synced_at?: string | null
          user_id: string
        }
        Update: {
          connected_account_id?: string
          course_id?: string
          created_at?: string
          external_topic_id?: string
          id?: string
          name?: string
          provider?: string
          provider_metadata?: Json
          provider_updated_at?: string | null
          stale?: boolean
          synced_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_topics_course_id_user_id_provider_connected_account__fkey"
            columns: [
              "course_id",
              "user_id",
              "provider",
              "connected_account_id",
            ]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: [
              "id",
              "user_id",
              "provider",
              "connected_account_id",
            ]
          },
        ]
      }
      courses: {
        Row: {
          classroom_role: string | null
          code: string | null
          connected_account_id: string
          course_state: string | null
          created_at: string
          external_course_id: string
          id: string
          name: string
          provider: string
          section: string | null
          user_id: string
        }
        Insert: {
          classroom_role?: string | null
          code?: string | null
          connected_account_id: string
          course_state?: string | null
          created_at?: string
          external_course_id: string
          id?: string
          name: string
          provider: string
          section?: string | null
          user_id: string
        }
        Update: {
          classroom_role?: string | null
          code?: string | null
          connected_account_id?: string
          course_state?: string | null
          created_at?: string
          external_course_id?: string
          id?: string
          name?: string
          provider?: string
          section?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "courses_connected_account_id_user_id_provider_fkey"
            columns: ["connected_account_id", "user_id", "provider"]
            isOneToOne: false
            referencedRelation: "connected_accounts"
            referencedColumns: ["id", "user_id", "provider"]
          },
          {
            foreignKeyName: "courses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      personal_task_courses: {
        Row: {
          course_id: string
          item_id: string
          provider: string
          user_id: string
        }
        Insert: {
          course_id: string
          item_id: string
          provider?: string
          user_id: string
        }
        Update: {
          course_id?: string
          item_id?: string
          provider?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "personal_task_courses_course_id_user_id_fkey"
            columns: ["course_id", "user_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "personal_task_courses_item_id_user_id_provider_fkey"
            columns: ["item_id", "user_id", "provider"]
            isOneToOne: false
            referencedRelation: "academic_items"
            referencedColumns: ["id", "user_id", "provider"]
          },
        ]
      }
      personal_task_states: {
        Row: {
          completed_at: string | null
          item_id: string
          priority: string
          progress: string
          updated_at: string
          user_id: string
        }
        Insert: {
          completed_at?: string | null
          item_id: string
          priority?: string
          progress?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          item_id?: string
          priority?: string
          progress?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "personal_task_states_item_id_user_id_fkey"
            columns: ["item_id", "user_id"]
            isOneToOne: false
            referencedRelation: "academic_items"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "personal_task_states_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string
          onboarding_completed: boolean
          timezone: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          full_name?: string
          onboarding_completed?: boolean
          timezone?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          full_name?: string
          onboarding_completed?: boolean
          timezone?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      provider_submissions: {
        Row: {
          alternate_link: string | null
          assigned_grade: number | null
          draft_grade: number | null
          id: string
          item_id: string
          last_verified_at: string
          late: boolean | null
          official_state: string
          provider: string
          provider_submission_id: string
          submitted_at: string | null
          user_id: string
        }
        Insert: {
          alternate_link?: string | null
          assigned_grade?: number | null
          draft_grade?: number | null
          id?: string
          item_id: string
          last_verified_at: string
          late?: boolean | null
          official_state: string
          provider: string
          provider_submission_id: string
          submitted_at?: string | null
          user_id: string
        }
        Update: {
          alternate_link?: string | null
          assigned_grade?: number | null
          draft_grade?: number | null
          id?: string
          item_id?: string
          last_verified_at?: string
          late?: boolean | null
          official_state?: string
          provider?: string
          provider_submission_id?: string
          submitted_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_submissions_item_id_user_id_provider_fkey"
            columns: ["item_id", "user_id", "provider"]
            isOneToOne: false
            referencedRelation: "academic_items"
            referencedColumns: ["id", "user_id", "provider"]
          },
          {
            foreignKeyName: "provider_submissions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      resource_links: {
        Row: {
          id: string
          item_id: string
          title: string
          url: string
          user_id: string
        }
        Insert: {
          id?: string
          item_id: string
          title: string
          url: string
          user_id: string
        }
        Update: {
          id?: string
          item_id?: string
          title?: string
          url?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "resource_links_item_id_user_id_fkey"
            columns: ["item_id", "user_id"]
            isOneToOne: false
            referencedRelation: "academic_items"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "resource_links_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      submission_attempts: {
        Row: {
          connected_account_id: string
          created_at: string
          error_code: string | null
          id: string
          idempotency_key: string
          item_id: string
          provider: string
          stage: string
          updated_at: string
          user_id: string
        }
        Insert: {
          connected_account_id: string
          created_at?: string
          error_code?: string | null
          id?: string
          idempotency_key: string
          item_id: string
          provider: string
          stage?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          connected_account_id?: string
          created_at?: string
          error_code?: string | null
          id?: string
          idempotency_key?: string
          item_id?: string
          provider?: string
          stage?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "submission_attempts_connected_account_id_user_id_provider_fkey"
            columns: ["connected_account_id", "user_id", "provider"]
            isOneToOne: false
            referencedRelation: "connected_accounts"
            referencedColumns: ["id", "user_id", "provider"]
          },
          {
            foreignKeyName: "submission_attempts_item_id_user_id_provider_connected_acc_fkey"
            columns: ["item_id", "user_id", "provider", "connected_account_id"]
            isOneToOne: false
            referencedRelation: "academic_items"
            referencedColumns: [
              "id",
              "user_id",
              "provider",
              "connected_account_id",
            ]
          },
          {
            foreignKeyName: "submission_attempts_item_id_user_id_provider_fkey"
            columns: ["item_id", "user_id", "provider"]
            isOneToOne: false
            referencedRelation: "academic_items"
            referencedColumns: ["id", "user_id", "provider"]
          },
          {
            foreignKeyName: "submission_attempts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      submission_resources: {
        Row: {
          attachment_state: string
          attempt_id: string
          created_at: string
          id: string
          provider_resource_id: string
          user_id: string
        }
        Insert: {
          attachment_state: string
          attempt_id: string
          created_at?: string
          id?: string
          provider_resource_id: string
          user_id: string
        }
        Update: {
          attachment_state?: string
          attempt_id?: string
          created_at?: string
          id?: string
          provider_resource_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "submission_resources_attempt_id_user_id_fkey"
            columns: ["attempt_id", "user_id"]
            isOneToOne: false
            referencedRelation: "submission_attempts"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "submission_resources_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      sync_runs: {
        Row: {
          connected_account_id: string
          error_code: string | null
          finished_at: string | null
          id: string
          provider: string
          started_at: string
          status: string
          trigger: string
          user_id: string
        }
        Insert: {
          connected_account_id: string
          error_code?: string | null
          finished_at?: string | null
          id?: string
          provider: string
          started_at?: string
          status: string
          trigger?: string
          user_id: string
        }
        Update: {
          connected_account_id?: string
          error_code?: string | null
          finished_at?: string | null
          id?: string
          provider?: string
          started_at?: string
          status?: string
          trigger?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sync_runs_connected_account_id_user_id_provider_fkey"
            columns: ["connected_account_id", "user_id", "provider"]
            isOneToOne: false
            referencedRelation: "connected_accounts"
            referencedColumns: ["id", "user_id", "provider"]
          },
          {
            foreignKeyName: "sync_runs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      kyu_google_connection: {
        Args: { p_action: string; p_args?: Json; p_user_id: string }
        Returns: Json
      }
      kyu_sync_claim_due_account: {
        Args: {
          p_lease_seconds?: number
          p_providers?: string[]
          p_worker_id: string
        }
        Returns: Json
      }
      m2_create_personal_task: {
        Args: {
          p_course_id: string
          p_description: string
          p_due_date: string
          p_priority: string
          p_progress: string
          p_request_id: string
          p_title: string
        }
        Returns: Json
      }
      m2_delete_personal_task: {
        Args: { p_expected_version: number; p_id: string }
        Returns: boolean
      }
      m2_list_personal_tasks: { Args: never; Returns: Json }
      m2_set_personal_progress: {
        Args: { p_expected_version: number; p_id: string; p_progress: string }
        Returns: Json
      }
      m2_task_json: { Args: { p_id: string }; Returns: Json }
      m2_update_personal_task: {
        Args: {
          p_course_id: string
          p_description: string
          p_due_date: string
          p_expected_version: number
          p_id: string
          p_priority: string
          p_progress: string
          p_title: string
        }
        Returns: Json
      }
      m2_validate_task: {
        Args: {
          p_course_id: string
          p_description: string
          p_due_date: string
          p_priority: string
          p_progress: string
          p_title: string
        }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
