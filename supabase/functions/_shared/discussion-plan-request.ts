import { z } from "zod";

/**
 * Body of `draft-discussion-plan`: the session, and whether the leader wants
 * the For Educators section. An older client sends no flag, which leaves it out.
 */
export const discussionPlanRequestSchema = z
  .object({
    sessionId: z.uuid(),
    showPrinciples: z.boolean().default(false),
  })
  .strict();

/**
 * Parsed request body.
 */
export type DiscussionPlanRequest = z.infer<typeof discussionPlanRequestSchema>;

/**
 * Facts the function has already checked. The decision does not read names.
 */
export type DraftAccessFacts = {
  /** True when the request carried an Authorization header. */
  readonly hasJwt: boolean;
  /** True when the caller's client could read the session row. */
  readonly sessionFound: boolean;
  /** True when `is_study_leader` answered yes for that session's study. */
  readonly isLeader: boolean;
  /** True when the session status is `published`. */
  readonly published: boolean;
};

/**
 * Whether this caller may draft, or the error code to return.
 */
export type DraftAccess =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly code: "missing_jwt" | "not_a_leader" | "invalid_input";
    };

/**
 * A leader of the session's study may draft only when that session is
 * published. A hidden session and a member both get `not_a_leader`, so the
 * response does not reveal another study's session.
 *
 * @param facts - What the caller's client already established.
 * @returns Permission to draft, or an error code.
 */
export function draftAccess(facts: DraftAccessFacts): DraftAccess {
  if (!facts.hasJwt) {
    return { ok: false, code: "missing_jwt" };
  }
  if (!facts.sessionFound || !facts.isLeader) {
    return { ok: false, code: "not_a_leader" };
  }
  if (!facts.published) {
    return { ok: false, code: "invalid_input" };
  }
  return { ok: true };
}

/**
 * Maps a missing key or a Groq HTTP status to an error code.
 * `null` means the body is a successful completion to parse.
 *
 * @param hasKey - True when `GROQ_API_KEY` is set.
 * @param status - Provider status, or null when there was no HTTP response.
 * @returns The error code, or null when the body should be read.
 */
export function discussionPlanProviderCode(
  hasKey: boolean,
  status: number | null,
): "plan_unavailable" | "plan_failed" | null {
  if (!hasKey || status === 429) {
    return "plan_unavailable";
  }
  if (status === null || (status >= 200 && status < 300)) {
    return null;
  }
  return "plan_failed";
}

/**
 * Reads the draft text from a Groq chat completion. Anything else is unusable.
 *
 * @param payload - Parsed provider JSON.
 * @returns The draft, or null.
 */
export function groqDraftText(payload: unknown): string | null {
  if (!isRecord(payload)) {
    return null;
  }
  const first = firstItem(payload.choices);
  if (!isRecord(first) || !isRecord(first.message)) {
    return null;
  }
  if (typeof first.message.content !== "string") {
    return null;
  }
  const draft = first.message.content.trim();
  return draft.length === 0 ? null : draft;
}

/**
 * First element of a JSON array, without treating the element as `any`.
 *
 * @param value - Unknown JSON.
 * @returns The first element, or null.
 */
function firstItem(value: unknown): unknown {
  if (!Array.isArray(value)) {
    return null;
  }
  const items = value as readonly unknown[];
  return items[0] ?? null;
}

/**
 * @param value - Unknown JSON.
 * @returns Whether it is a plain object.
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
