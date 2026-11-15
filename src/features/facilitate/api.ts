import { getSupabase } from "../../lib/supabase";
import { FacilitationRequestError } from "./model/facilitation-error";
import {
  facilitationErrorMessage,
  parseFacilitationSummary,
} from "./model/facilitation-summary";
import type { FacilitationSummary } from "./model/facilitation-summary";

/**
 * Loads the leaders-only summary. The database rejects a member, and this
 * function turns that rejection into the same message as a missing session.
 *
 * @param sessionId - Session a leader is reviewing.
 * @returns The parsed summary.
 * @throws {FacilitationRequestError} When the call fails or the payload is unusable.
 */
export async function readFacilitationSummary(
  sessionId: string,
): Promise<FacilitationSummary> {
  if (sessionId.length === 0) {
    throw new FacilitationRequestError(facilitationErrorMessage(null));
  }

  const { data, error } = await getSupabase().rpc("facilitation_summary", {
    session_id: sessionId,
  });
  if (error || data === null) {
    throw new FacilitationRequestError(facilitationErrorMessage(error));
  }

  const summary = parseFacilitationSummary(data);
  if (!summary) {
    throw new FacilitationRequestError(facilitationErrorMessage(null));
  }
  return summary;
}
