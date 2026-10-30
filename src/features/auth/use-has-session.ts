import { useEffect, useState } from "react";

import { getSupabase } from "../../lib/supabase";

/**
 * Whether a session exists. Null until Auth emits its first event.
 * Listens for presence only; token refresh stays on the session gate.
 */
export function useHasSession(): boolean | null {
  const [hasSession, setHasSession] = useState<boolean | null>(null);

  useEffect(() => {
    let unsubscribe = (): void => undefined;

    try {
      const { data } = getSupabase().auth.onAuthStateChange(
        (_event, session) => {
          setHasSession(session !== null);
        },
      );
      unsubscribe = () => {
        data.subscription.unsubscribe();
      };
    } catch {
      queueMicrotask(() => {
        setHasSession(false);
      });
    }

    return () => {
      unsubscribe();
    };
  }, []);

  return hasSession;
}
