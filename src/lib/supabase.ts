import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

const MISSING_SUPABASE_ENV_MESSAGE =
  "Missing or invalid EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY. Add them to .env.local and restart the app.";

const supabaseEnvSchema = z.object({
  url: z.string().trim().url(),
  anonKey: z.string().trim().min(1),
});

/**
 * Narrows an env value to string, or undefined when missing or not a string.
 */
function envString(raw: unknown): string | undefined {
  return typeof raw === "string" ? raw : undefined;
}

/**
 * Result of reading public Supabase env at runtime.
 */
export type SupabaseEnvResult =
  | { readonly ok: true; readonly url: string; readonly anonKey: string }
  | { readonly ok: false; readonly message: string };

/**
 * Reads the public Supabase URL and anon key from the environment.
 */
export function readSupabaseEnv(): SupabaseEnvResult {
  const parsed = supabaseEnvSchema.safeParse({
    url: envString(process.env.EXPO_PUBLIC_SUPABASE_URL),
    anonKey: envString(process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY),
  });

  if (!parsed.success) {
    return { ok: false, message: MISSING_SUPABASE_ENV_MESSAGE };
  }

  return { ok: true, url: parsed.data.url, anonKey: parsed.data.anonKey };
}

const supabaseEnv = readSupabaseEnv();

/** Human-readable error when public env is missing; null when valid. */
export const supabaseEnvError = supabaseEnv.ok ? null : supabaseEnv.message;

/** Shared Supabase client, or null when public env is missing. */
export const supabase: SupabaseClient | null = supabaseEnv.ok
  ? createClient(supabaseEnv.url, supabaseEnv.anonKey)
  : null;
