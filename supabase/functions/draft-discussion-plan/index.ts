import { createClient } from "@supabase/supabase-js";

import {
  anonymizeDiscussion,
  DISCUSSION_PLAN_TOKEN_LIMIT,
  discussionDataMessage,
  estimateTokens,
  fitDiscussionEvidence,
  groqChatBody,
  passageFromSessionVerses,
  passageTextForPlan,
  textResourcesForPlan,
} from "../_shared/anonymize-discussion.ts";
import type {
  LeaderNote,
  PassageVerse,
} from "../_shared/anonymize-discussion.ts";
import {
  discussionPlanProviderCode,
  discussionPlanRequestSchema,
  draftAccess,
  groqDraftText,
} from "../_shared/discussion-plan-request.ts";
import {
  discussionPlanSystemPrompt,
  readDiscussionPlanPrompt,
} from "../_shared/read-discussion-plan-prompt.ts";
import type { DiscussionPlanDatabase } from "./database.ts";

const GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions";

/**
 * Headers the browser requires before it will POST from the production site.
 * The preflight is an OPTIONS request and carries no Groq key.
 */
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

/**
 * Drafts a discussion plan for a leader. The draft is not stored.
 */
Deno.serve((request) => handleDraft(request));

/**
 * Authorizes the caller, anonymizes the summary, and asks Groq for a draft.
 *
 * @param request - POST with `{ sessionId }`.
 * @returns The draft, or a short error code.
 */
async function handleDraft(request: Request): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  if (request.method !== "POST") {
    return jsonError(400, "invalid_input");
  }

  const authorization = request.headers.get("Authorization");
  if (!authorization) {
    return jsonError(401, "missing_jwt");
  }

  const body = await readJson(request);
  const parsed = discussionPlanRequestSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, "invalid_input");
  }

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !anonKey) {
    console.error("draft-discussion-plan missing supabase env");
    return jsonError(502, "plan_failed");
  }

  const caller = createClient<DiscussionPlanDatabase>(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const sessionResult = await caller
    .from("sessions")
    .select("id, study_id, status, translation")
    .eq("id", parsed.data.sessionId)
    .maybeSingle();
  if (sessionResult.error) {
    console.error("draft-discussion-plan session");
    return jsonError(502, "plan_failed");
  }

  const session = sessionResult.data;
  let isLeader = false;
  if (session) {
    const leaderResult = await caller.rpc("is_study_leader", {
      target_study_id: session.study_id,
    });
    isLeader = !leaderResult.error && leaderResult.data === true;
  }

  const access = draftAccess({
    hasJwt: true,
    sessionFound: session !== null,
    isLeader,
    published: session?.status === "published",
  });
  if (!access.ok) {
    const status = access.code === "invalid_input" ? 400 : 403;
    return jsonError(status, access.code);
  }
  if (!session) {
    return jsonError(403, "not_a_leader");
  }

  const [summaryResult, passage, notes] = await Promise.all([
    caller.rpc("facilitation_summary", { session_id: session.id }),
    loadPassage(caller, session.id, session.translation),
    loadLeaderNotes(caller, session.id),
  ]);
  if (summaryResult.error || summaryResult.data === null) {
    console.error("draft-discussion-plan summary");
    return jsonError(502, "plan_failed");
  }
  if (!passage || !notes) {
    return jsonError(502, "plan_failed");
  }

  const evidence = anonymizeDiscussion(
    summaryResult.data,
    passageTextForPlan(session.translation, passage),
    notes,
  );
  if (!evidence) {
    console.error("draft-discussion-plan evidence");
    return jsonError(502, "plan_failed");
  }

  let promptFile: string;
  try {
    promptFile = await readDiscussionPlanPrompt();
  } catch {
    console.error("draft-discussion-plan prompt");
    return jsonError(502, "plan_failed");
  }
  if (promptFile.trim().length === 0) {
    console.error("draft-discussion-plan prompt");
    return jsonError(502, "plan_failed");
  }
  const systemPrompt = discussionPlanSystemPrompt(
    promptFile,
    parsed.data.showPrinciples,
  );

  const fitted = fitDiscussionEvidence(evidence, systemPrompt);
  const dataMessage = discussionDataMessage(fitted);
  const requestBody = groqChatBody(systemPrompt, dataMessage);
  if (estimateTokens(requestBody) > DISCUSSION_PLAN_TOKEN_LIMIT) {
    console.error("draft-discussion-plan token limit");
    return jsonError(502, "plan_failed");
  }

  const key = groqKey();
  if (key === null) {
    return jsonError(503, "plan_unavailable");
  }

  return requestDraft(key, requestBody);
}

/**
 * Loads the leader's text resources. A link is omitted. A failed read or a
 * row that is neither text nor a link fails the draft.
 *
 * @param caller - Client authenticated as the leader.
 * @param sessionId - Published session.
 * @returns Notes in reading order, or null when the read failed.
 */
async function loadLeaderNotes(
  caller: ReturnType<typeof createClient<DiscussionPlanDatabase>>,
  sessionId: string,
): Promise<LeaderNote[] | null> {
  const result = await caller
    .from("resources")
    .select("id, type, body, sort")
    .eq("session_id", sessionId)
    .order("sort", { ascending: true })
    .order("id", { ascending: true });
  if (result.error || result.data === null) {
    console.error("draft-discussion-plan resources");
    return null;
  }
  const notes = textResourcesForPlan(result.data);
  if (notes === null) {
    console.error("draft-discussion-plan resources");
    return null;
  }
  return notes;
}

/**
 * Loads verse text for a World English Bible session and skips it otherwise.
 *
 * @param caller - Client authenticated as the leader.
 * @param sessionId - Published session.
 * @param translation - `web` or `esv`.
 * @returns Passage verses, or null when a `web` read failed.
 */
async function loadPassage(
  caller: ReturnType<typeof createClient<DiscussionPlanDatabase>>,
  sessionId: string,
  translation: string,
): Promise<PassageVerse[] | null> {
  if (translation !== "web") {
    return [];
  }
  const verses = await caller.rpc("session_verses", { session_id: sessionId });
  if (verses.error || verses.data === null) {
    console.error("draft-discussion-plan verses");
    return null;
  }
  return passageFromSessionVerses(verses.data);
}

/**
 * Calls Groq and returns the draft text. The key is never written to the response.
 *
 * @param key - `GROQ_API_KEY`.
 * @param requestBody - Chat completion JSON, already within the token limit.
 * @returns The draft, or a provider error code.
 */
async function requestDraft(
  key: string,
  requestBody: string,
): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(GROQ_CHAT_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: requestBody,
      signal: AbortSignal.timeout(45_000),
    });
  } catch (error) {
    const name = error instanceof Error ? error.name : "Error";
    console.error("draft-discussion-plan provider", name);
    return jsonError(502, "plan_failed");
  }

  const failure = discussionPlanProviderCode(true, response.status);
  if (failure !== null) {
    const detail = await response.text();
    console.error(
      "draft-discussion-plan provider",
      response.status,
      detail.split(key).join("[redacted]").slice(0, 500),
    );
    const status = failure === "plan_unavailable" ? 503 : 502;
    return jsonError(status, failure);
  }

  const payload = await readResponseJson(response);
  const draft = groqDraftText(payload);
  if (draft === null) {
    console.error("draft-discussion-plan empty draft");
    return jsonError(502, "plan_failed");
  }
  return jsonResult(200, { draft });
}

/**
 * @returns The Groq key, or null when it is unset.
 */
function groqKey(): string | null {
  const key = Deno.env.get("GROQ_API_KEY");
  if (key === undefined || key.trim().length === 0) {
    return null;
  }
  return key.trim();
}

/**
 * @param request - HTTP request.
 * @returns Parsed JSON, or null when the body is not JSON.
 */
async function readJson(request: Request): Promise<unknown> {
  try {
    return (await request.json()) as unknown;
  } catch {
    return null;
  }
}

/**
 * @param response - Provider response.
 * @returns Parsed JSON, or null.
 */
async function readResponseJson(response: Response): Promise<unknown> {
  try {
    return (await response.json()) as unknown;
  } catch {
    return null;
  }
}

/**
 * @param status - HTTP status.
 * @param code - Short error code.
 * @returns A JSON error. The body is only the code.
 */
function jsonError(status: number, code: string): Response {
  return jsonResult(status, { error: code });
}

/**
 * @param status - HTTP status.
 * @param body - JSON body.
 * @returns The response.
 */
function jsonResult(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...CORS_HEADERS },
  });
}
