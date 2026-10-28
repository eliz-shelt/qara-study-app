import { readRequiredParam, readUuidParam } from "../../src/lib/route-params";

const VALID_UUID = "550e8400-e29b-41d4-a716-446655440000";

describe("readRequiredParam", () => {
  it("accepts a non-empty string", () => {
    expect(readRequiredParam("abc")).toEqual({ ok: true, value: "abc" });
  });

  it("rejects undefined", () => {
    expect(readRequiredParam(undefined)).toEqual({ ok: false });
  });

  it("rejects an empty string", () => {
    expect(readRequiredParam("")).toEqual({ ok: false });
  });

  it("rejects an array", () => {
    expect(readRequiredParam(["abc"])).toEqual({ ok: false });
  });
});

describe("readUuidParam", () => {
  it("accepts a UUID string", () => {
    expect(readUuidParam(VALID_UUID)).toEqual({
      ok: true,
      value: VALID_UUID,
    });
  });

  it("rejects a non-UUID string", () => {
    expect(readUuidParam("not-a-uuid")).toEqual({ ok: false });
  });

  it("rejects undefined", () => {
    expect(readUuidParam(undefined)).toEqual({ ok: false });
  });
});
