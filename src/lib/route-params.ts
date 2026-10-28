import { z } from "zod";

const uuidParamSchema = z.uuid();

/**
 * Result of reading a required Expo Router path param.
 */
export type RouteParamResult =
  { readonly ok: true; readonly value: string } | { readonly ok: false };

/**
 * Reads a single non-empty path param from Expo Router search params.
 */
export function readRequiredParam(
  value: string | string[] | undefined,
): RouteParamResult {
  if (typeof value === "string" && value.length > 0) {
    return { ok: true, value };
  }
  return { ok: false };
}

/**
 * Reads a path param that must be a UUID (for example `studyId` or `sessionId`).
 */
export function readUuidParam(
  value: string | string[] | undefined,
): RouteParamResult {
  const required = readRequiredParam(value);
  if (!required.ok) {
    return { ok: false };
  }

  const parsed = uuidParamSchema.safeParse(required.value);
  if (!parsed.success) {
    return { ok: false };
  }

  return { ok: true, value: parsed.data };
}
