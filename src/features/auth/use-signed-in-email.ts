import type { Session } from "@supabase/supabase-js";
import { useEffect, useState } from "react";

import { getSupabase } from "../../lib/supabase";

/**
 * Email on the current session, or null when there is no email to show.
 */
function sessionEmail(session: Session | null): string | null {
  const email = session?.user.email;
  return typeof email === "string" && email.length > 0 ? email : null;
}

/**
 * Email of the signed-in user. Null while signed out, still loading, or when
 * the session has no email. Listens for the email only; token refresh stays
 * on the session gate.
 */
export function useSignedInEmail(): string | null {
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    let unsubscribe = (): void => undefined;

    try {
      const { data } = getSupabase().auth.onAuthStateChange(
        (_event, session) => {
          setEmail(sessionEmail(session));
        },
      );
      unsubscribe = () => {
        data.subscription.unsubscribe();
      };
    } catch {
      queueMicrotask(() => {
        setEmail(null);
      });
    }

    return () => {
      unsubscribe();
    };
  }, []);

  return email;
}
