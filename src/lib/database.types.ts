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
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      discussion_plans: {
        Row: {
          created_at: string
          session_id: string
          storage_path: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          session_id: string
          storage_path: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          session_id?: string
          storage_path?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "discussion_plans_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      invites: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          email: string | null
          expires_at: string | null
          id: string
          revoked_at: string | null
          study_id: string
        }
        Insert: {
          code: string
          created_at?: string
          created_by?: string | null
          email?: string | null
          expires_at?: string | null
          id?: string
          revoked_at?: string | null
          study_id: string
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          email?: string | null
          expires_at?: string | null
          id?: string
          revoked_at?: string | null
          study_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "invites_study_id_fkey"
            columns: ["study_id"]
            isOneToOne: false
            referencedRelation: "studies"
            referencedColumns: ["id"]
          },
        ]
      }
      passages: {
        Row: {
          end_ref: number
          id: string
          session_id: string
          sort: number
          start_ref: number
        }
        Insert: {
          end_ref: number
          id?: string
          session_id: string
          sort?: number
          start_ref: number
        }
        Update: {
          end_ref?: number
          id?: string
          session_id?: string
          sort?: number
          start_ref?: number
        }
        Relationships: [
          {
            foreignKeyName: "passages_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      posts: {
        Row: {
          audio_path: string | null
          author_id: string | null
          body: string
          created_at: string
          deleted_at: string | null
          end_offset: number
          end_ref: number
          id: string
          is_public: boolean
          kind: string
          session_id: string
          start_offset: number
          start_ref: number
          updated_at: string
        }
        Insert: {
          audio_path?: string | null
          author_id?: string | null
          body: string
          created_at?: string
          deleted_at?: string | null
          end_offset: number
          end_ref: number
          id?: string
          is_public?: boolean
          kind: string
          session_id: string
          start_offset: number
          start_ref: number
          updated_at?: string
        }
        Update: {
          audio_path?: string | null
          author_id?: string | null
          body?: string
          created_at?: string
          deleted_at?: string | null
          end_offset?: number
          end_ref?: number
          id?: string
          is_public?: boolean
          kind?: string
          session_id?: string
          start_offset?: number
          start_ref?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "posts_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_private: {
        Row: {
          birthdate: string
          social_contract_accepted_at: string
          user_id: string
        }
        Insert: {
          birthdate: string
          social_contract_accepted_at: string
          user_id: string
        }
        Update: {
          birthdate?: string
          social_contract_accepted_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          display_name: string
          id: string
        }
        Insert: {
          display_name: string
          id: string
        }
        Update: {
          display_name?: string
          id?: string
        }
        Relationships: []
      }
      reactions: {
        Row: {
          created_at: string
          session_id: string
          type: string
          updated_at: string
          user_id: string
          verse_ref: number
        }
        Insert: {
          created_at?: string
          session_id: string
          type: string
          updated_at?: string
          user_id: string
          verse_ref: number
        }
        Update: {
          created_at?: string
          session_id?: string
          type?: string
          updated_at?: string
          user_id?: string
          verse_ref?: number
        }
        Relationships: [
          {
            foreignKeyName: "reactions_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      replies: {
        Row: {
          audio_path: string | null
          author_id: string | null
          body: string
          created_at: string
          deleted_at: string | null
          id: string
          parent_reply_id: string | null
          post_id: string
          updated_at: string
        }
        Insert: {
          audio_path?: string | null
          author_id?: string | null
          body: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          parent_reply_id?: string | null
          post_id: string
          updated_at?: string
        }
        Update: {
          audio_path?: string | null
          author_id?: string | null
          body?: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          parent_reply_id?: string | null
          post_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "replies_parent_reply_id_fkey"
            columns: ["parent_reply_id"]
            isOneToOne: false
            referencedRelation: "replies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "replies_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      resources: {
        Row: {
          body: string | null
          id: string
          session_id: string
          sort: number
          type: string
          url: string | null
        }
        Insert: {
          body?: string | null
          id?: string
          session_id: string
          sort?: number
          type: string
          url?: string | null
        }
        Update: {
          body?: string | null
          id?: string
          session_id?: string
          sort?: number
          type?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "resources_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      scripture_verses: {
        Row: {
          fetched_at: string
          text: string
          translation: string
          verse_ref: number
        }
        Insert: {
          fetched_at?: string
          text: string
          translation: string
          verse_ref: number
        }
        Update: {
          fetched_at?: string
          text?: string
          translation?: string
          verse_ref?: number
        }
        Relationships: []
      }
      sessions: {
        Row: {
          created_at: string
          id: string
          meeting_at: string | null
          status: string
          study_id: string
          title: string
          translation: string
        }
        Insert: {
          created_at?: string
          id?: string
          meeting_at?: string | null
          status?: string
          study_id: string
          title: string
          translation?: string
        }
        Update: {
          created_at?: string
          id?: string
          meeting_at?: string | null
          status?: string
          study_id?: string
          title?: string
          translation?: string
        }
        Relationships: [
          {
            foreignKeyName: "sessions_study_id_fkey"
            columns: ["study_id"]
            isOneToOne: false
            referencedRelation: "studies"
            referencedColumns: ["id"]
          },
        ]
      }
      studies: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          social_contract: string | null
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
          social_contract?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          social_contract?: string | null
        }
        Relationships: []
      }
      study_members: {
        Row: {
          contract_acknowledged_at: string | null
          joined_at: string
          role: string
          study_id: string
          user_id: string
        }
        Insert: {
          contract_acknowledged_at?: string | null
          joined_at?: string
          role?: string
          study_id: string
          user_id: string
        }
        Update: {
          contract_acknowledged_at?: string | null
          joined_at?: string
          role?: string
          study_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_members_study_id_fkey"
            columns: ["study_id"]
            isOneToOne: false
            referencedRelation: "studies"
            referencedColumns: ["id"]
          },
        ]
      }
      study_removals: {
        Row: {
          removed_at: string
          removed_by: string | null
          study_id: string
          user_id: string
        }
        Insert: {
          removed_at?: string
          removed_by?: string | null
          study_id: string
          user_id: string
        }
        Update: {
          removed_at?: string
          removed_by?: string | null
          study_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_removals_study_id_fkey"
            columns: ["study_id"]
            isOneToOne: false
            referencedRelation: "studies"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      add_passage: {
        Args: { end_ref: unknown; session_id: string; start_ref: unknown }
        Returns: string
      }
      allow_rejoin: {
        Args: { study_id: string; user_id: string }
        Returns: undefined
      }
      create_study: {
        Args: { description?: string; name: string; social_contract?: string }
        Returns: string
      }
      delete_study: { Args: { study_id: string }; Returns: undefined }
      facilitation_summary: { Args: { session_id: string }; Returns: Json }
      grant_admin: {
        Args: { study_id: string; user_id: string }
        Returns: undefined
      }
      grant_leader: {
        Args: { study_id: string; user_id: string }
        Returns: undefined
      }
      is_display_name_available: { Args: { name: string }; Returns: boolean }
      is_study_leader: { Args: { target_study_id: string }; Returns: boolean }
      join_study: {
        Args: { acknowledged_contract?: boolean; code: string }
        Returns: {
          status: string
          study_id: string
        }[]
      }
      leave_study: { Args: { study_id: string }; Returns: undefined }
      list_study_removals: {
        Args: { study_id: string }
        Returns: {
          display_name: string
          removed_at: string
          user_id: string
        }[]
      }
      preview_invite: {
        Args: { code: string }
        Returns: {
          name: string
          social_contract: string
        }[]
      }
      publish_session: { Args: { session_id: string }; Returns: undefined }
      reaction_counts: {
        Args: { session_id: string }
        Returns: {
          count: number
          type: string
          verse_ref: number
        }[]
      }
      remove_member: {
        Args: { study_id: string; user_id: string }
        Returns: undefined
      }
      revoke_leader: {
        Args: { study_id: string; user_id: string }
        Returns: undefined
      }
      session_footnotes: {
        Args: { session_id: string }
        Returns: {
          body: string
          passage_id: string
          verse_ref: number
        }[]
      }
      session_verses: {
        Args: { session_id: string }
        Returns: {
          passage_id: string
          text: string
          verse_ref: number
        }[]
      }
      step_down_admin: { Args: { study_id: string }; Returns: undefined }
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
