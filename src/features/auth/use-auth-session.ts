import type { Session } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { AppState, Platform } from "react-native";

import { registerAutoRefresh } from "../../lib/auth-options";
import { getSupabase } from "../../lib/supabase";
import { supabaseEnvError } from "../../lib/supabase-env";
import {
  isRecoveryCallback,
  markPasswordRecovery,
} from "./model/password-recovery";

/**
 * Auth subscription state used by the session gate.
 */
export type AuthSessionState =
  | { readonly status: "loading" }
  | {
      readonly status: "ready";
      readonly hasSession: boolean;
      readonly userId: string | null;
    }
  | {
      readonly status: "error";
      readonly hasSession: boolean;
      readonly userId: string | null;
      readonly message: string;
    };

/**
 * Subscribes to Supabase Auth and reports whether a session is present.
 * `onAuthStateChange` emits `INITIAL_SESSION` on subscribe, so no separate
 * `getSession` call is needed.
 */
export function useAuthSession(): AuthSessionState {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(supabaseEnvError !== null);
  const [message, setMessage] = useState<string | null>(
    supabaseEnvError ? "Supabase is not configured." : null,
  );

  useEffect(() => {
    if (supabaseEnvError) {
      return;
    }

    let stopAutoRefresh: () => void = () => undefined;
    let unsubscribe: () => void = () => undefined;

    try {
      if (Platform.OS === "web" && isRecoveryCallback(window.location.href)) {
        markPasswordRecovery();
      }
      const supabase = getSupabase();
      const { data } = supabase.auth.onAuthStateChange((event, nextSession) => {
        if (event === "PASSWORD_RECOVERY") {
          markPasswordRecovery();
        }
        setSession(nextSession);
        setReady(true);
        if (nextSession) {
          setMessage(null);
        }
      });
      unsubscribe = () => data.subscription.unsubscribe();

      if (Platform.OS !== "web") {
        stopAutoRefresh = registerAutoRefresh(supabase.auth, AppState, () =>
          setMessage("Could not refresh your session. Try again."),
        );
      }
    } catch {
      queueMicrotask(() => {
        setMessage("Could not read your session. Try again.");
        setReady(true);
      });
    }

    return () => {
      stopAutoRefresh();
      unsubscribe();
    };
  }, []);

  if (!ready) {
    return { status: "loading" };
  }

  const hasSession = session !== null;
  const userId = session?.user.id ?? null;
  if (message) {
    return { status: "error", hasSession, userId, message };
  }
  return { status: "ready", hasSession, userId };
}
