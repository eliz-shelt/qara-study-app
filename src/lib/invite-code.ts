import { z } from "zod";

/**
 * Invite codes use 8 characters from `A-Z` and `2-9`, excluding `O`, `0`, `I`, and `1`
 * (see `plan.md` Locked decisions).
 */
const INVITE_CODE_PATTERN = /^[A-HJ-NP-Z2-9]{8}$/;

/** Zod schema for a study invite code in the Locked-decisions format. */
export const inviteCodeSchema = z.string().length(8).regex(INVITE_CODE_PATTERN);
