/**
 * Signed-in destinations in the bottom menu.
 * Practices and Activity are reserved routes; their screens can still be placeholders.
 */
export const APP_NAV_ITEMS = [
  { id: "studies", label: "Studies", path: "/studies" },
  { id: "practices", label: "Practices", path: "/practices" },
  { id: "activity", label: "Activity", path: "/activity" },
  { id: "profile", label: "Profile", path: "/profile" },
] as const;

/**
 * One destination in the bottom menu.
 */
export type AppNavItem = (typeof APP_NAV_ITEMS)[number];

/**
 * Stable id for a bottom-menu destination.
 */
export type AppNavId = AppNavItem["id"];

/**
 * Which menu destination contains this path, or null when the path is outside the menu.
 * A study, session, or other child of Studies stays on Studies.
 *
 * @param pathname - Current path, with or without a trailing slash.
 */
export function activeAppNavId(pathname: string): AppNavId | null {
  const path = normalizePath(pathname);
  const match = APP_NAV_ITEMS.find(
    (item) => path === item.path || path.startsWith(`${item.path}/`),
  );
  return match?.id ?? null;
}

/**
 * Removes a trailing slash except on the root path.
 *
 * @param pathname - Path from the router.
 */
function normalizePath(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.slice(0, -1);
  }
  return pathname;
}
