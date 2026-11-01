import {
  canAcknowledgeJoin,
  JOIN_MESSAGES,
  joinNeedsAcknowledgement,
  joinResultFromRows,
  knownJoinErrorMessage,
  parseInviteCode,
  previewResultFromRows,
  toInvitePreview,
} from "../../../src/features/studies/model/join-study";

describe("parseInviteCode", () => {
  it("trims and uppercases a valid code", () => {
    expect(parseInviteCode("  abc23xyz  ")).toEqual({
      ok: true,
      code: "ABC23XYZ",
    });
  });

  it("rejects a blank code", () => {
    expect(parseInviteCode("   ")).toEqual({
      ok: false,
      message: JOIN_MESSAGES.codeRequired,
    });
  });

  it("rejects the wrong length and excluded characters", () => {
    expect(parseInviteCode("ABC23XY")).toEqual({
      ok: false,
      message: JOIN_MESSAGES.codeInvalid,
    });
    expect(parseInviteCode("ABCD0I1O")).toEqual({
      ok: false,
      message: JOIN_MESSAGES.codeInvalid,
    });
  });
});

describe("toInvitePreview", () => {
  it("keeps the name and contract", () => {
    expect(
      toInvitePreview({
        name: "  Test Study  ",
        social_contract: "  Be kind.  ",
      }),
    ).toEqual({ name: "Test Study", socialContract: "Be kind." });
  });

  it("treats a missing or blank contract as none", () => {
    expect(
      toInvitePreview({ name: "Open Study", social_contract: null }),
    ).toEqual({ name: "Open Study", socialContract: null });
    expect(
      toInvitePreview({ name: "Open Study", social_contract: "   " }),
    ).toEqual({ name: "Open Study", socialContract: null });
  });
});

describe("canAcknowledgeJoin", () => {
  it("allows joining when the study has no contract", () => {
    expect(joinNeedsAcknowledgement(null)).toBe(false);
    expect(canAcknowledgeJoin(null, false)).toBe(true);
  });

  it("blocks until the contract is acknowledged", () => {
    expect(joinNeedsAcknowledgement("Be kind.")).toBe(true);
    expect(canAcknowledgeJoin("Be kind.", false)).toBe(false);
    expect(canAcknowledgeJoin("Be kind.", true)).toBe(true);
  });
});

describe("previewResultFromRows", () => {
  it("reads the first row", () => {
    expect(
      previewResultFromRows([
        { name: "Test Study", social_contract: "Be kind." },
      ]),
    ).toEqual({
      ok: true,
      preview: { name: "Test Study", socialContract: "Be kind." },
    });
  });

  it("fails when the preview has no row", () => {
    expect(previewResultFromRows([])).toEqual({
      ok: false,
      formMessage: JOIN_MESSAGES.couldNotPreview,
    });
    expect(previewResultFromRows(null)).toEqual({
      ok: false,
      formMessage: JOIN_MESSAGES.couldNotPreview,
    });
  });
});

describe("joinResultFromRows", () => {
  const studyId = "00000000-0000-4000-8000-000000000001";

  it("returns joined and already_member", () => {
    expect(
      joinResultFromRows([{ study_id: studyId, status: "joined" }]),
    ).toEqual({ ok: true, studyId, status: "joined" });
    expect(
      joinResultFromRows([{ study_id: studyId, status: "already_member" }]),
    ).toEqual({ ok: true, studyId, status: "already_member" });
  });

  it("fails on an empty result or an unknown status", () => {
    expect(joinResultFromRows([])).toEqual({
      ok: false,
      formMessage: JOIN_MESSAGES.couldNotJoin,
    });
    expect(
      joinResultFromRows([{ study_id: studyId, status: "leader" }]),
    ).toEqual({ ok: false, formMessage: JOIN_MESSAGES.couldNotJoin });
  });
});

describe("knownJoinErrorMessage", () => {
  it("maps each named failure and hides other database text", () => {
    expect(knownJoinErrorMessage({ message: "invalid_invite" })).toBe(
      JOIN_MESSAGES.codeInvalid,
    );
    expect(knownJoinErrorMessage({ message: "", code: "P0002" })).toBe(
      JOIN_MESSAGES.codeInvalid,
    );
    expect(knownJoinErrorMessage({ message: "removed_from_study" })).toBe(
      JOIN_MESSAGES.removed,
    );
    expect(knownJoinErrorMessage({ message: "contract_required" })).toBe(
      JOIN_MESSAGES.contractRequired,
    );
    expect(knownJoinErrorMessage({ message: "profile_required" })).toBe(
      JOIN_MESSAGES.profileRequired,
    );
    expect(
      knownJoinErrorMessage({ message: "relation invites does not exist" }),
    ).toBeNull();
    expect(knownJoinErrorMessage(null)).toBeNull();
  });
});
