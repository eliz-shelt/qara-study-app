import { readRequiredParam } from "../../src/lib/route-params";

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
