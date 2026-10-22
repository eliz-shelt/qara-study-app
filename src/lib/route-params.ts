/**
 * Result of reading a required Expo Router path param.
 */
export type RouteParamResult =
  | { readonly ok: true; readonly value: string }
  | { readonly ok: false };

/**
 * Reads a single non-empty path param from Expo Router search params.
 */
export function readRequiredParam(
  value: string | string[] | undefined
): RouteParamResult {
  if (typeof value === "string" && value.length > 0) {
    return { ok: true, value };
  }
  return { ok: false };
}
