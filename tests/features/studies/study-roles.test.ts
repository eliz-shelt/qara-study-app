import type { StudyMember } from "../../../src/features/studies/model/study-roles";
import {
  canManageMembers,
  knownRoleChangeErrorMessage,
  memberActionsFor,
  ROLE_MESSAGES,
  roleChangeLeavesStudy,
  roleChangeNeedsConfirmation,
  selfActionsFor,
  toRemovedMembers,
  toStudyMembers,
} from "../../../src/features/studies/model/study-roles";

/**
 * Builds a member for the action rules.
 */
function member(overrides: Partial<StudyMember> = {}): StudyMember {
  return {
    userId: "00000000-0000-4000-8000-000000000002",
    displayName: "target",
    role: "member",
    isSelf: false,
    ...overrides,
  };
}

describe("memberActionsFor", () => {
  it("lets an admin promote or remove a member", () => {
    expect(memberActionsFor("admin", member())).toEqual([
      "grantLeader",
      "grantAdmin",
      "removeMember",
    ]);
  });

  it("lets an admin revoke or promote a leader, but not remove one", () => {
    expect(memberActionsFor("admin", member({ role: "leader" }))).toEqual([
      "revokeLeader",
      "grantAdmin",
    ]);
  });

  it("offers no action on another admin", () => {
    expect(memberActionsFor("admin", member({ role: "admin" }))).toEqual([]);
    expect(memberActionsFor("leader", member({ role: "admin" }))).toEqual([]);
  });

  it("lets a leader remove only members", () => {
    expect(memberActionsFor("leader", member())).toEqual(["removeMember"]);
    expect(memberActionsFor("leader", member({ role: "leader" }))).toEqual([]);
  });

  it("offers a member no actions on others", () => {
    expect(memberActionsFor("member", member())).toEqual([]);
  });

  it("offers no list actions on yourself", () => {
    expect(
      memberActionsFor("admin", member({ role: "leader", isSelf: true })),
    ).toEqual([]);
  });
});

describe("selfActionsFor", () => {
  it("gives admins step down, leave, and delete", () => {
    expect(selfActionsFor("admin")).toEqual([
      "stepDownAdmin",
      "leaveStudy",
      "deleteStudy",
    ]);
  });

  it("gives leaders and members only leave", () => {
    expect(selfActionsFor("leader")).toEqual(["leaveStudy"]);
    expect(selfActionsFor("member")).toEqual(["leaveStudy"]);
  });
});

describe("canManageMembers", () => {
  it("is true for leaders and admins only", () => {
    expect(canManageMembers("admin")).toBe(true);
    expect(canManageMembers("leader")).toBe(true);
    expect(canManageMembers("member")).toBe(false);
  });
});

describe("roleChangeNeedsConfirmation", () => {
  it("confirms changes the person cannot simply undo", () => {
    expect(roleChangeNeedsConfirmation("removeMember")).toBe(true);
    expect(roleChangeNeedsConfirmation("grantAdmin")).toBe(true);
    expect(roleChangeNeedsConfirmation("stepDownAdmin")).toBe(true);
    expect(roleChangeNeedsConfirmation("leaveStudy")).toBe(true);
    expect(roleChangeNeedsConfirmation("deleteStudy")).toBe(true);
  });

  it("applies reversible changes at once", () => {
    expect(roleChangeNeedsConfirmation("grantLeader")).toBe(false);
    expect(roleChangeNeedsConfirmation("revokeLeader")).toBe(false);
    expect(roleChangeNeedsConfirmation("allowRejoin")).toBe(false);
  });
});

describe("roleChangeLeavesStudy", () => {
  it("is true only for leaving and deleting", () => {
    expect(roleChangeLeavesStudy("leaveStudy")).toBe(true);
    expect(roleChangeLeavesStudy("deleteStudy")).toBe(true);
    expect(roleChangeLeavesStudy("stepDownAdmin")).toBe(false);
    expect(roleChangeLeavesStudy("removeMember")).toBe(false);
  });
});

describe("knownRoleChangeErrorMessage", () => {
  it("maps each named failure", () => {
    expect(knownRoleChangeErrorMessage({ message: "last_admin" })).toBe(
      ROLE_MESSAGES.lastAdmin,
    );
    expect(knownRoleChangeErrorMessage({ message: "admin_required" })).toBe(
      ROLE_MESSAGES.adminRequired,
    );
    expect(knownRoleChangeErrorMessage({ message: "leader_required" })).toBe(
      ROLE_MESSAGES.leaderRequired,
    );
    expect(knownRoleChangeErrorMessage({ message: "adult_required" })).toBe(
      ROLE_MESSAGES.adultRequired,
    );
    expect(
      knownRoleChangeErrorMessage({ message: "invalid_target_role" }),
    ).toBe(ROLE_MESSAGES.invalidTargetRole);
    expect(knownRoleChangeErrorMessage({ message: "not_a_member" })).toBe(
      ROLE_MESSAGES.notAMember,
    );
    expect(knownRoleChangeErrorMessage({ message: "not_removed" })).toBe(
      ROLE_MESSAGES.notRemoved,
    );
  });

  it("hides other database text", () => {
    expect(
      knownRoleChangeErrorMessage({ message: "relation does not exist" }),
    ).toBeNull();
    expect(knownRoleChangeErrorMessage(null)).toBeNull();
  });
});

describe("toStudyMembers", () => {
  const viewerId = "00000000-0000-4000-8000-000000000001";

  it("joins names, marks the viewer, and sorts by role then name", () => {
    expect(
      toStudyMembers(
        [
          { user_id: "m2", role: "member" },
          { user_id: viewerId, role: "leader" },
          { user_id: "m1", role: "member" },
          { user_id: "a1", role: "admin" },
        ],
        [
          { id: "m2", display_name: "zed" },
          { id: viewerId, display_name: "me" },
          { id: "m1", display_name: "amy" },
          { id: "a1", display_name: "boss" },
        ],
        viewerId,
      ),
    ).toEqual([
      { userId: "a1", displayName: "boss", role: "admin", isSelf: false },
      { userId: viewerId, displayName: "me", role: "leader", isSelf: true },
      { userId: "m1", displayName: "amy", role: "member", isSelf: false },
      { userId: "m2", displayName: "zed", role: "member", isSelf: false },
    ]);
  });

  it("fails on a missing name or an unknown role", () => {
    expect(
      toStudyMembers([{ user_id: "m1", role: "member" }], [], viewerId),
    ).toBeNull();
    expect(
      toStudyMembers(
        [{ user_id: "m1", role: "owner" }],
        [{ id: "m1", display_name: "amy" }],
        viewerId,
      ),
    ).toBeNull();
  });
});

describe("toRemovedMembers", () => {
  it("keeps the order and maps the fields", () => {
    expect(
      toRemovedMembers([
        {
          user_id: "r1",
          display_name: "gone",
          removed_at: "2026-11-04T00:00:00Z",
        },
      ]),
    ).toEqual([
      {
        userId: "r1",
        displayName: "gone",
        removedAt: "2026-11-04T00:00:00Z",
      },
    ]);
  });
});
