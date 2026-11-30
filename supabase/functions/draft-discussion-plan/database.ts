/**
 * JSON values the facilitation summary returns.
 */
export type Json =
  | string
  | number
  | boolean
  | null
  | { readonly [key: string]: Json | undefined }
  | readonly Json[];

/**
 * The tables and functions this Edge Function calls as the signed-in user.
 * It is not the app's generated `Database` type, which lives outside the
 * functions bundle.
 */
export type DiscussionPlanDatabase = {
  /** PostgREST version the generated app types use. */
  __InternalSupabase: {
    /** Installed PostgREST version. */
    PostgrestVersion: "14.18";
  };
  /** Public schema. */
  public: {
    /** Tables the function selects. */
    Tables: {
      /** Session row used to find the study, status, and translation. */
      sessions: {
        /** Columns this function reads. */
        Row: {
          /** Session id. */
          id: string;
          /** Study that owns the session. */
          study_id: string;
          /** `draft` or `published`. */
          status: string;
          /** `web` or `esv`. */
          translation: string;
        };
        /** Unused. The function does not insert. */
        Insert: {
          /** Session id. */
          id?: string;
          /** Study id. */
          study_id: string;
          /** Status. */
          status?: string;
          /** Translation. */
          translation?: string;
        };
        /** Unused. The function does not update. */
        Update: {
          /** Session id. */
          id?: string;
          /** Study id. */
          study_id?: string;
          /** Status. */
          status?: string;
          /** Translation. */
          translation?: string;
        };
        /** No embedded resources. */
        Relationships: [];
      };
      /** Member-visible notes and links on the session. */
      resources: {
        /** Columns this function reads. */
        Row: {
          /** Resource id. */
          id: string;
          /** Session that owns the resource. */
          session_id: string;
          /** `text` or `link`. */
          type: string;
          /** Note text, or a link's label. */
          body: string | null;
          /** Reading order. */
          sort: number;
        };
        /** Unused. The function does not insert. */
        Insert: {
          /** Session id. */
          session_id: string;
          /** `text` or `link`. */
          type: string;
        };
        /** Unused. The function does not update. */
        Update: {
          /** Note text, or a link's label. */
          body?: string | null;
        };
        /** No embedded resources. */
        Relationships: [];
      };
    };
    /** No views. */
    Views: {
      [_ in never]: never;
    };
    /** Functions the caller may execute. */
    Functions: {
      /** Leaders-only summary. */
      facilitation_summary: {
        /** Session argument. */
        Args: { session_id: string };
        /** Summary JSON. */
        Returns: Json;
      };
      /** True when the caller leads the study. */
      is_study_leader: {
        /** Study argument. */
        Args: { target_study_id: string };
        /** Whether the caller is a leader or admin. */
        Returns: boolean;
      };
      /** Verse text for a session the caller can read. */
      session_verses: {
        /** Session argument. */
        Args: { session_id: string };
        /** One row per verse. */
        Returns: {
          /** Passage id. */
          passage_id: string;
          /** Verse text. */
          text: string;
          /** Encoded verse reference. */
          verse_ref: number;
        }[];
      };
    };
    /** No enums. */
    Enums: {
      [_ in never]: never;
    };
    /** No composite types. */
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
