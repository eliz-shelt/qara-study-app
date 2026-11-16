import {
  CREATE_STUDY_PATH,
  isStudyLeader,
  sortStudyMemberships,
  STUDIES_MESSAGES,
  STUDIES_PATH,
  studiesListRoleLabel,
  studyPath,
  studyRoleLabel,
  toStudyMembership,
  type StudyMembership,
} from "../../../src/features/studies/model/study-membership";

/**
 * One membership used by the list tests.
 */
function membership(overrides: Partial<StudyMembership> = {}): StudyMembership {
  return {
    id: "00000000-0000-4000-8000-000000000001",
    name: "Test Study",
    description: "Gospel of John",
    role: "admin",
    ...overrides,
  };
}

describe("toStudyMembership", () => {
  it("keeps a member role and the study fields", () => {
    expect(
      toStudyMembership({
        role: "member",
        study: {
          id: membership().id,
          name: "Test Study",
          description: null,
        },
      }),
    ).toEqual(membership({ description: null, role: "member" }));
  });

  it("rejects an unknown role or a missing study", () => {
    expect(
      toStudyMembership({
        role: "owner",
        study: {
          id: membership().id,
          name: "Test Study",
          description: null,
        },
      }),
    ).toBeNull();
    expect(toStudyMembership({ role: "admin", study: null })).toBeNull();
  });
});

describe("sortStudyMemberships", () => {
  it("orders by name, then id", () => {
    const later = membership({
      id: "00000000-0000-4000-8000-000000000002",
      name: "Alpha",
    });
    const earlier = membership({ name: "Alpha" });
    const beta = membership({
      id: "00000000-0000-4000-8000-000000000003",
      name: "Beta",
    });

    expect(sortStudyMemberships([beta, later, earlier])).toEqual([
      earlier,
      later,
      beta,
    ]);
  });
});

describe("study paths and role labels", () => {
  it("builds the list, create, and study paths", () => {
    expect(STUDIES_PATH).toBe("/studies");
    expect(CREATE_STUDY_PATH).toBe("/studies/new");
    expect(studyPath(membership().id)).toBe(`/studies/${membership().id}`);
  });

  it("labels each role", () => {
    expect(studyRoleLabel("member")).toBe("Member");
    expect(studyRoleLabel("leader")).toBe("Leader");
    expect(studyRoleLabel("admin")).toBe("Admin");
  });

  it("uses Member or Leader on the studies list", () => {
    expect(studiesListRoleLabel("member")).toBe("Member");
    expect(studiesListRoleLabel("leader")).toBe("Leader");
    expect(studiesListRoleLabel("admin")).toBe("Leader");
  });

  it("invites an empty list without blaming the person", () => {
    expect(STUDIES_MESSAGES.empty).toBe("Nothing's here yet.");
    expect(STUDIES_MESSAGES.create).toBe("Create a Study");
    expect(STUDIES_MESSAGES.join).toBe("Join a Study");
  });

  it("treats leaders and admins as leaders", () => {
    expect(isStudyLeader("member")).toBe(false);
    expect(isStudyLeader("leader")).toBe(true);
    expect(isStudyLeader("admin")).toBe(true);
  });
});
