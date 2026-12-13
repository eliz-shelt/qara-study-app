/**
 * Path a signed-in user lands on when no safe return path is given.
 */
export const SIGNED_IN_HOME = "/studies" as const;

/**
 * Paths that exist only for signed-out users.
 * `/` is the landing page and stays open when a session exists.
 * `/reset-password` is not listed. A recovery link creates a session, and
 * that session stays on the reset screen until the new password is saved.
 */
const SIGNED_OUT_ENTRY_PATHS: readonly string[] = [
  "/sign-in",
  "/sign-up",
  "/forgot-password",
];

/**
 * Routes a `returnTo` value may point at. Keep in sync with `app/`.
 */
const APP_ROUTE_PATTERNS: readonly RegExp[] = [
  /^\/activity$/,
  /^\/practices$/,
  /^\/practices\/[^/?#]+$/,
  /^\/practices\/[^/?#]+\/[^/?#]+$/,
  /^\/profile$/,
  /^\/studies$/,
  /^\/studies\/[^/?#]+$/,
  /^\/studies\/[^/?#]+\/sessions\/[^/?#]+$/,
  /^\/studies\/[^/?#]+\/sessions\/[^/?#]+\/facilitate$/,
  /^\/join\/[^/?#]+$/,
];

/**
 * Input to {@link resolveGateDestination}.
 */
export type GateInput = {
  readonly pathname: string;
  readonly hasSession: boolean;
  /** Raw `returnTo` search param, if any. */
  readonly returnTo?: string | undefined;
};

/**
 * True when `returnTo` is a same-app path that matches a known route.
 * Rejects protocol-relative URLs, schemes, and backslashes.
 */
export function isSafeReturnPath(returnTo: string | undefined): boolean {
  if (returnTo === undefined) {
    return false;
  }
  if (!returnTo.startsWith("/") || returnTo.startsWith("//")) {
    return false;
  }
  if (returnTo.includes("\\")) {
    return false;
  }
  return APP_ROUTE_PATTERNS.some((pattern) => pattern.test(returnTo));
}

/**
 * Where a signed-in user on a signed-out entry path should go, or null to stay.
 * Signed-out access to protected screens is blocked by `Stack.Protected`, so a
 * signed-out user never needs a redirect from this model.
 */
export function resolveGateDestination({
  pathname,
  hasSession,
  returnTo,
}: GateInput): string | null {
  if (
    !hasSession ||
    !SIGNED_OUT_ENTRY_PATHS.includes(normalizePath(pathname))
  ) {
    return null;
  }
  return isSafeReturnPath(returnTo) ? (returnTo as string) : SIGNED_IN_HOME;
}

/**
 * Builds the `returnTo` value that brings a user back to an invite link.
 */
export function joinReturnPath(code: string): string {
  return `/join/${code}`;
}

/**
 * What the invite stub can offer. Sign-in and sign-up are only for someone
 * who still needs an account. After that, those links return to this same
 * invite, so a signed-in person gets Studies instead.
 */
export type JoinScreenAction = "sign-in" | "sign-up" | "studies";

/**
 * Actions for the invite stub at `/join/[code]`.
 */
export function joinScreenActions(
  hasSession: boolean,
): readonly JoinScreenAction[] {
  if (hasSession) {
    return ["studies"];
  }
  return ["sign-in", "sign-up"];
}

/**
 * A signed-out path, or that path with a safe invite return.
 */
type PathWithReturn<Path extends string> =
  | Path
  | {
      readonly pathname: Path;
      readonly params: { readonly returnTo: string };
    };

/**
 * Keeps a safe `returnTo` and drops any other value so an invite path
 * cannot be replaced by an open redirect.
 *
 * @param pathname - Signed-out screen that should come back to the invite.
 * @param returnTo - Raw return path from the current screen.
 */
function pathWithReturn<Path extends string>(
  pathname: Path,
  returnTo: string | undefined,
): PathWithReturn<Path> {
  if (returnTo !== undefined && isSafeReturnPath(returnTo)) {
    return { pathname, params: { returnTo } };
  }
  return pathname;
}

/**
 * Where a screen sends someone who needs an account.
 * A safe invite path is kept. Anything else is dropped.
 */
export type SignUpHref = PathWithReturn<"/sign-up">;

/**
 * Where a screen sends someone who already has an account.
 * A safe invite path is kept. Anything else is dropped.
 */
export type SignInHref = PathWithReturn<"/sign-in">;

/**
 * Sign-in link. Keeps a safe `returnTo` and drops any other value.
 *
 * @param returnTo - Raw return path from the current screen.
 */
export function signInHref(returnTo: string | undefined): SignInHref {
  return pathWithReturn("/sign-in", returnTo);
}

/**
 * Sign-up link. Keeps a safe `returnTo` and drops any other value.
 *
 * @param returnTo - Raw return path from the current screen.
 */
export function signUpHref(returnTo: string | undefined): SignUpHref {
  return pathWithReturn("/sign-up", returnTo);
}

/**
 * Removes a trailing slash except on the root path.
 */
function normalizePath(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.slice(0, -1);
  }
  return pathname;
}
