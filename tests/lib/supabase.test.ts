import { getSupabase, SupabaseConfigError } from "../../src/lib/supabase";

describe("getSupabase", () => {
  const originalUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const originalKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

  afterEach(() => {
    process.env.EXPO_PUBLIC_SUPABASE_URL = originalUrl;
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = originalKey;
  });

  it("throws SupabaseConfigError when env is missing", () => {
    delete process.env.EXPO_PUBLIC_SUPABASE_URL;
    delete process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

    expect(() => getSupabase()).toThrow(SupabaseConfigError);
  });

  it("throws SupabaseConfigError when the url is invalid", () => {
    process.env.EXPO_PUBLIC_SUPABASE_URL = "not-a-url";
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = "key";

    expect(() => getSupabase()).toThrow(SupabaseConfigError);
  });
});
