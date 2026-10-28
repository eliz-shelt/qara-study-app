import {
  shouldClearQueryCache,
  shouldRetryQuery,
} from "../../src/lib/query-client";

describe("shouldRetryQuery", () => {
  it.each([
    { code: "42501" },
    { code: "PGRST301" },
    { code: "PGRST116" },
    { status: 400 },
    { status: 401 },
    { status: 403 },
    { status: 404 },
  ])("does not retry client error %j", (error) => {
    expect(shouldRetryQuery(0, error)).toBe(false);
  });

  it("retries network errors up to twice", () => {
    const error = new TypeError("Network request failed");

    expect(shouldRetryQuery(0, error)).toBe(true);
    expect(shouldRetryQuery(1, error)).toBe(true);
    expect(shouldRetryQuery(2, error)).toBe(false);
  });

  it("retries server errors up to twice", () => {
    expect(shouldRetryQuery(0, { status: 503 })).toBe(true);
    expect(shouldRetryQuery(2, { status: 503 })).toBe(false);
  });

  it("retries unknown non-object errors up to twice", () => {
    expect(shouldRetryQuery(0, "boom")).toBe(true);
    expect(shouldRetryQuery(0, null)).toBe(true);
  });
});

describe("shouldClearQueryCache", () => {
  it("clears on sign-out", () => {
    expect(shouldClearQueryCache("user-a", null)).toBe(true);
  });

  it("clears when a different user signs in", () => {
    expect(shouldClearQueryCache("user-a", "user-b")).toBe(true);
  });

  it("keeps the cache when the user is unchanged", () => {
    expect(shouldClearQueryCache("user-a", "user-a")).toBe(false);
  });

  it("keeps the cache on the first sign-in and while signed out", () => {
    expect(shouldClearQueryCache(null, "user-a")).toBe(false);
    expect(shouldClearQueryCache(null, null)).toBe(false);
  });
});
