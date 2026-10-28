import { inviteCodeSchema } from "../../src/lib/invite-code";

describe("inviteCodeSchema", () => {
  it("accepts a valid 8-character code", () => {
    expect(inviteCodeSchema.safeParse("ABC23XYZ").success).toBe(true);
  });

  it("rejects excluded letters and digits", () => {
    expect(inviteCodeSchema.safeParse("ABCD0I1O").success).toBe(false);
  });

  it("rejects wrong length", () => {
    expect(inviteCodeSchema.safeParse("ABC23XY").success).toBe(false);
    expect(inviteCodeSchema.safeParse("ABC23XYZ9").success).toBe(false);
  });

  it("rejects lowercase", () => {
    expect(inviteCodeSchema.safeParse("abc23xyz").success).toBe(false);
  });
});
