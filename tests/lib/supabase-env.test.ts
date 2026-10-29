import { supabaseProjectUrl } from "../../src/lib/supabase-env";

describe("supabaseProjectUrl", () => {
  it("keeps a project origin", () => {
    expect(supabaseProjectUrl("https://example.supabase.co")).toBe(
      "https://example.supabase.co",
    );
  });

  it("drops a trailing slash", () => {
    expect(supabaseProjectUrl("https://example.supabase.co/")).toBe(
      "https://example.supabase.co",
    );
  });

  it("strips a REST URL down to the project origin", () => {
    expect(supabaseProjectUrl("https://example.supabase.co/rest/v1/")).toBe(
      "https://example.supabase.co",
    );
  });

  it("leaves a non-REST path unchanged", () => {
    expect(supabaseProjectUrl("http://127.0.0.1:54321/custom")).toBe(
      "http://127.0.0.1:54321/custom",
    );
  });
});
