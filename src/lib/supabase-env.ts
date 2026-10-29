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
 * Returns the project origin the Supabase client expects.
 *
 * The client appends `/rest/v1` and `/auth/v1` itself. The dashboard's REST
 * URL already ends in `/rest/v1`, and using that value doubles the segment.
 */
export function supabaseProjectUrl(url: string): string {
  const parsed = new URL(url);
  const path = parsed.pathname.replace(/\/+$/, "");
  if (path === "" || path === "/rest/v1") {
    return parsed.origin;
  }
  return url;
}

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

  return {
    ok: true,
    url: supabaseProjectUrl(parsed.data.url),
    anonKey: parsed.data.anonKey,
  };
}

/** Human-readable error when public env is missing; null when valid. */
export const supabaseEnvError: string | null = (() => {
  const env = readSupabaseEnv();
  return env.ok ? null : env.message;
})();
