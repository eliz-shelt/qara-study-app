/**
 * Path the gate sends a signed-out user to.
 */
export const SIGNED_OUT_HOME = "/" as const;

/**
 * Path the gate sends a signed-in user to.
 */
export const SIGNED_IN_HOME = "/studies" as const;

/**
 * Destination chosen by the session gate, or null to stay.
 */
export type SessionGateRedirect =
  typeof SIGNED_OUT_HOME | typeof SIGNED_IN_HOME | null;

/**
 * True when a signed-out user may stay on this path.
 */
export function isPublicPath(pathname: string): boolean {
  const path = normalizePath(pathname);
  return path === "/" || path === "/sign-up" || isJoinPath(path);
}

/**
 * Where to send the user for the current path and session presence.
 * Returns null when the user may stay.
 */
export function sessionGateRedirect(
  pathname: string,
  hasSession: boolean,
): SessionGateRedirect {
  if (pathname === "") {
    return null;
  }

  const path = normalizePath(pathname);

  if (!hasSession) {
    return isPublicPath(path) ? null : SIGNED_OUT_HOME;
  }

  if (path === "/" || path === "/sign-up") {
    return SIGNED_IN_HOME;
  }

  return null;
}

/**
 * True when the path is the join entry route or a join code segment.
 */
function isJoinPath(pathname: string): boolean {
  return pathname === "/join" || pathname.startsWith("/join/");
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
