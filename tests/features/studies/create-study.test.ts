import {
  canCreateStudy,
  CREATE_STUDY_MESSAGES,
  createStudyRequestFailure,
  parseCreateStudy,
  STUDY_DESCRIPTION_MAX_LENGTH,
  STUDY_NAME_MAX_LENGTH,
  STUDY_SOCIAL_CONTRACT_MAX_LENGTH,
  toCreateStudyArgs,
  type CreateStudyFormInput,
} from "../../../src/features/studies/model/create-study";

const TODAY = new Date(Date.UTC(2026, 9, 30));

/**
 * A form that passes validation.
 */
function validInput(
  overrides: Partial<CreateStudyFormInput> = {},
): CreateStudyFormInput {
  return {
    name: "  Test Study  ",
    description: "  Gospel of John  ",
    socialContract: "  Be kind.  ",
    ...overrides,
  };
}

describe("canCreateStudy", () => {
  it("allows an adult", () => {
    expect(canCreateStudy("1990-05-01", TODAY)).toBe(true);
  });

  it("allows someone who turns 18 today", () => {
    expect(canCreateStudy("2008-10-30", TODAY)).toBe(true);
  });

  it("hides create from a teen", () => {
    expect(canCreateStudy("2008-10-31", TODAY)).toBe(false);
  });

  it("hides create when the birthdate is missing or invalid", () => {
    expect(canCreateStudy(null, TODAY)).toBe(false);
    expect(canCreateStudy("  ", TODAY)).toBe(false);
    expect(canCreateStudy("not-a-date", TODAY)).toBe(false);
    expect(canCreateStudy("2026-10-31", TODAY)).toBe(false);
  });
});

describe("parseCreateStudy", () => {
  it("trims the name and optional text", () => {
    expect(parseCreateStudy(validInput())).toEqual({
      ok: true,
      value: {
        name: "Test Study",
        description: "Gospel of John",
        socialContract: "Be kind.",
      },
    });
  });

  it("stores blank optional fields as null", () => {
    expect(
      parseCreateStudy(validInput({ description: "   ", socialContract: "" })),
    ).toEqual({
      ok: true,
      value: {
        name: "Test Study",
        description: null,
        socialContract: null,
      },
    });
  });

  it("rejects a blank name", () => {
    expect(parseCreateStudy(validInput({ name: "   " }))).toEqual({
      ok: false,
      fieldErrors: { name: CREATE_STUDY_MESSAGES.nameRequired },
    });
  });

  it("rejects text past the database limits", () => {
    const parsed = parseCreateStudy(
      validInput({
        name: "a".repeat(STUDY_NAME_MAX_LENGTH + 1),
        description: "b".repeat(STUDY_DESCRIPTION_MAX_LENGTH + 1),
        socialContract: "c".repeat(STUDY_SOCIAL_CONTRACT_MAX_LENGTH + 1),
      }),
    );

    expect(parsed).toEqual({
      ok: false,
      fieldErrors: {
        name: CREATE_STUDY_MESSAGES.nameTooLong,
        description: CREATE_STUDY_MESSAGES.descriptionTooLong,
        socialContract: CREATE_STUDY_MESSAGES.socialContractTooLong,
      },
    });
  });

  it("accepts text at the database limits", () => {
    const parsed = parseCreateStudy(
      validInput({
        name: "a".repeat(STUDY_NAME_MAX_LENGTH),
        description: "b".repeat(STUDY_DESCRIPTION_MAX_LENGTH),
        socialContract: "c".repeat(STUDY_SOCIAL_CONTRACT_MAX_LENGTH),
      }),
    );

    expect(parsed.ok).toBe(true);
  });
});

describe("toCreateStudyArgs", () => {
  it("omits blank optional fields", () => {
    expect(
      toCreateStudyArgs({
        name: "Test Study",
        description: null,
        socialContract: null,
      }),
    ).toEqual({ name: "Test Study" });
  });

  it("sends optional text when it is present", () => {
    expect(
      toCreateStudyArgs({
        name: "Test Study",
        description: "Gospel of John",
        socialContract: "Be kind.",
      }),
    ).toEqual({
      name: "Test Study",
      description: "Gospel of John",
      social_contract: "Be kind.",
    });
  });
});

describe("createStudyRequestFailure", () => {
  it("explains an adult-only refusal", () => {
    expect(createStudyRequestFailure({ message: "adult_required" })).toEqual({
      ok: false,
      fieldErrors: {},
      formMessage: CREATE_STUDY_MESSAGES.adultRequired,
    });
  });

  it("points a missing name at the name field", () => {
    expect(
      createStudyRequestFailure({ message: "study_name_required" }),
    ).toEqual({
      ok: false,
      fieldErrors: { name: CREATE_STUDY_MESSAGES.nameRequired },
    });
  });

  it("keeps other database errors generic", () => {
    expect(createStudyRequestFailure({ message: "permission denied" })).toEqual(
      {
        ok: false,
        fieldErrors: {},
        formMessage: CREATE_STUDY_MESSAGES.couldNotCreate,
      },
    );
    expect(createStudyRequestFailure(null)).toEqual({
      ok: false,
      fieldErrors: {},
      formMessage: CREATE_STUDY_MESSAGES.couldNotCreate,
    });
  });
});
