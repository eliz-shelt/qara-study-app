import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { Platform } from "react-native";

import { buildAuthOptions } from "./auth-options";
import type { Database } from "./database.types";
import { readSupabaseEnv } from "./supabase-env";

/**
 * Thrown when the public Supabase env is missing or invalid.
 */
export class SupabaseConfigError extends Error {
  /**
   * Creates the error with the user-facing env message.
   */
  constructor(message: string) {
    super(message);
    this.name = "SupabaseConfigError";
  }
}

let client: SupabaseClient<Database> | null = null;

/**
 * Returns the shared typed Supabase client, creating it on first use.
 *
 * @throws {SupabaseConfigError} When the public Supabase env is missing or invalid.
 */
export function getSupabase(): SupabaseClient<Database> {
  if (client) {
    return client;
  }
  const env = readSupabaseEnv();
  if (!env.ok) {
    throw new SupabaseConfigError(env.message);
  }
  client = createClient<Database>(env.url, env.anonKey, {
    auth: buildAuthOptions(Platform.OS),
  });
  return client;
}
