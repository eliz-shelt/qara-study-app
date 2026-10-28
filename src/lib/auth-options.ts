import AsyncStorage from "@react-native-async-storage/async-storage";
import type { SupabaseClientOptions } from "@supabase/supabase-js";
import type { AppStateStatus } from "react-native";

/**
 * Platform names the auth options depend on.
 */
export type AuthPlatform = "web" | "ios" | "android" | "windows" | "macos";

/**
 * Auth options passed to `createClient`.
 */
export type AuthOptions = NonNullable<SupabaseClientOptions<"public">["auth"]>;

/**
 * Builds Supabase Auth options for a platform. Web keeps the default browser
 * storage. Native uses AsyncStorage, because React Native has no `localStorage`.
 */
export function buildAuthOptions(platform: AuthPlatform): AuthOptions {
  const isWeb = platform === "web";
  return {
    ...(isWeb ? {} : { storage: AsyncStorage }),
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: isWeb,
  };
}

/**
 * The subset of Supabase Auth that controls token refresh.
 */
export interface AutoRefreshControl {
  readonly startAutoRefresh: () => Promise<void>;
  readonly stopAutoRefresh: () => Promise<void>;
}

/**
 * The subset of React Native `AppState` used to follow foreground changes.
 */
export interface AppStateSource {
  readonly addEventListener: (
    type: "change",
    listener: (state: AppStateStatus) => void,
  ) => { readonly remove: () => void };
}

/**
 * Runs token refresh only while the app is active, and returns a cleanup function.
 * Refresh failures are passed to `onError` instead of being dropped.
 */
export function registerAutoRefresh(
  auth: AutoRefreshControl,
  appState: AppStateSource,
  onError: (error: unknown) => void,
): () => void {
  const subscription = appState.addEventListener("change", (state) => {
    const change =
      state === "active" ? auth.startAutoRefresh() : auth.stopAutoRefresh();
    change.catch(onError);
  });
  return () => subscription.remove();
}
