import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { useAuthSession } from "../auth/use-auth-session";
import {
  GUIDE_IDS,
  markGuideSeen,
  shouldShowGuide,
  type GuideId,
} from "./model/guides";
import {
  GUIDE_STORE_MESSAGES,
  GuideStoreError,
  guidesStorageKey,
  readSeenGuides,
  writeSeenGuides,
} from "./model/guide-storage";

/**
 * The signed-in account's dismissed introductions.
 */
export type SeenGuidesState = {
  /** True after the device store has answered, including a failed read. */
  readonly ready: boolean;
  /** Ids dismissed on this device. A failed read lists every id so cards stay closed. */
  readonly seen: readonly GuideId[];
  /** Set when a read or save fails. Null after a successful read. */
  readonly error: string | null;
  /**
   * Records that the person finished or skipped an introduction.
   *
   * @param id - The introduction to close.
   */
  readonly dismiss: (id: GuideId) => void;
  /**
   * True when this introduction should open now.
   *
   * @param id - The introduction for the screen that is open.
   * @returns Whether to show its cards.
   */
  readonly shouldShow: (id: GuideId) => boolean;
};

const SeenGuidesContext = createContext<SeenGuidesState | null>(null);

const CLOSED_GUIDES: SeenGuidesState = {
  ready: false,
  seen: [],
  error: null,
  dismiss() {
    return undefined;
  },
  shouldShow() {
    return false;
  },
};

const UNREADABLE_GUIDES: SeenGuidesState = {
  ready: true,
  seen: GUIDE_IDS,
  error: GUIDE_STORE_MESSAGES.couldNotRead,
  dismiss() {
    return undefined;
  },
  shouldShow() {
    return false;
  },
};

/**
 * Shares one seen-list across the signed-in screens.
 * A new account remounts the loader, so one person's list never leaks to the next.
 *
 * @param props - The signed-in navigator.
 * @param props.children - Screens that may show an introduction.
 */
export function SeenGuidesProvider({
  children,
}: {
  readonly children: ReactNode;
}) {
  const auth = useAuthSession();
  const userId = auth.status === "loading" ? null : auth.userId;
  if (userId === null) {
    return (
      <SeenGuidesContext.Provider value={CLOSED_GUIDES}>
        {children}
      </SeenGuidesContext.Provider>
    );
  }
  if (guidesStorageKey(userId) === null) {
    return (
      <SeenGuidesContext.Provider value={UNREADABLE_GUIDES}>
        {children}
      </SeenGuidesContext.Provider>
    );
  }
  return (
    <LoadedSeenGuides key={userId} userId={userId}>
      {children}
    </LoadedSeenGuides>
  );
}

/**
 * The seen-list for the signed-in navigator.
 *
 * @returns The shared state.
 * @throws {Error} When a screen calls this outside `SeenGuidesProvider`.
 */
export function useSeenGuidesState(): SeenGuidesState {
  const value = useContext(SeenGuidesContext);
  if (value === null) {
    throw new Error("Seen guides are unavailable outside the signed-in app.");
  }
  return value;
}

/**
 * Loads one account's seen list. Remount when the account changes.
 *
 * @param props - The account and the screens under it.
 * @param props.userId - The signed-in user id.
 * @param props.children - Screens that may show an introduction.
 */
function LoadedSeenGuides({
  userId,
  children,
}: {
  readonly userId: string;
  readonly children: ReactNode;
}) {
  const guides = useLoadedSeenGuides(userId);
  return (
    <SeenGuidesContext.Provider value={guides}>
      {children}
    </SeenGuidesContext.Provider>
  );
}

/**
 * Loads and updates one account's seen list.
 * A failed read hides every introduction for this visit.
 *
 * @param userId - The signed-in user id.
 * @returns The seen list and the controls that change it.
 */
function useLoadedSeenGuides(userId: string): SeenGuidesState {
  const [seen, setSeen] = useState<readonly GuideId[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seenRef = useRef<readonly GuideId[]>([]);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    readSeenGuides(AsyncStorage, userId)
      .then((ids) => {
        if (!active) {
          return;
        }
        seenRef.current = ids;
        setSeen(ids);
        setError(null);
        setReady(true);
      })
      .catch((caught: unknown) => {
        if (!active) {
          return;
        }
        const hidden = [...GUIDE_IDS];
        seenRef.current = hidden;
        setSeen(hidden);
        setError(storeMessage(caught, GUIDE_STORE_MESSAGES.couldNotRead));
        setReady(true);
      });
    return () => {
      active = false;
    };
  }, [userId]);

  /**
   * Closes an introduction and stores the new list.
   *
   * @param id - The introduction the person finished or skipped.
   */
  function dismiss(id: GuideId): void {
    const next = markGuideSeen(seenRef.current, id);
    seenRef.current = next;
    setSeen(next);
    writeSeenGuides(AsyncStorage, userId, next).catch((caught: unknown) => {
      if (!mounted.current) {
        return;
      }
      setError(storeMessage(caught, GUIDE_STORE_MESSAGES.couldNotSave));
    });
  }

  return {
    ready,
    seen,
    error,
    dismiss,
    shouldShow(id: GuideId): boolean {
      return ready && shouldShowGuide(id, seen);
    },
  };
}

/**
 * The message from a store failure, or the fallback when the rejection is not one.
 *
 * @param caught - The rejection.
 * @param fallback - The message to use for any other rejection.
 * @returns A sentence the screen can show.
 */
function storeMessage(caught: unknown, fallback: string): string {
  if (caught instanceof GuideStoreError) {
    return caught.message;
  }
  return fallback;
}
