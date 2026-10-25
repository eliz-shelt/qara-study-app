import type { Session } from "@supabase/supabase-js";
import { useEffect, useState } from "react";

import { getSupabase } from "../../lib/supabase";
import { supabaseEnvError } from "../../lib/supabase-env";

/**
 * Auth subscription state used by the session gate.
 */
export type AuthSessionState =
  | { readonly status: "loading" }
  | { readonly status: "ready"; readonly hasSession: boolean }
  | {
      readonly status: "error";
      readonly hasSession: boolean;
      readonly message: string;
    };

/**
 * Subscribes to Supabase Auth and reports whether a session is present.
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
    const supabase = getSupabase();

    let cancelled = false;

    void supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (cancelled) {
          return;
        }
        if (error) {
          setMessage("Could not read your session. Try again.");
          setSession(null);
          setReady(true);
          return;
        }
        setSession(data.session);
        setReady(true);
      })
      .catch(() => {
        if (cancelled) {
          return;
        }
        setMessage("Could not read your session. Try again.");
        setSession(null);
        setReady(true);
      });

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (cancelled) {
        return;
      }
      setSession(nextSession);
      setReady(true);
      if (nextSession) {
        setMessage(null);
      }
    });

    return () => {
      cancelled = true;
      data.subscription.unsubscribe();
    };
  }, []);

  if (!ready) {
    return { status: "loading" };
  }

  const hasSession = session !== null;
  if (message) {
    return { status: "error", hasSession, message };
  }
  return { status: "ready", hasSession };
}
