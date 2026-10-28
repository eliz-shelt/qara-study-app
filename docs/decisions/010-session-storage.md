# 010 — Session storage

## Context

React Native has no `localStorage`, so a Supabase client created without `auth` options keeps the session in memory only. The session is lost when the app closes, and tokens stop refreshing after the app is backgrounded (`fixes.md` step 24, finding S7).

## Options

1. **Recommended:** AsyncStorage (`@react-native-async-storage/async-storage`). The device stores the session unencrypted. This is Supabase's standard Expo setup.
2. Encrypted storage: an AES key in `expo-secure-store` encrypts the session kept in AsyncStorage, because SecureStore's roughly 2 KB value limit is too small for a session. Adds `expo-secure-store`, `aes-js`, and `react-native-get-random-values`.

## Decision

Option 1, chosen under the School version of step 24.

- `buildAuthOptions(platform)` in `src/lib/auth-options.ts` sets `storage` on native only. Web keeps the browser default. All platforms set `persistSession` and `autoRefreshToken`. Only web sets `detectSessionInUrl`.
- On native, `registerAutoRefresh` starts token refresh when the app becomes active and stops it otherwise. `useAuthSession` registers it once and removes it on unmount.

## Consequences

- A person with physical access to an unlocked device or its backup can read the session token. This is acceptable for the school version.
- Deferred: encrypted storage (option 2). Step 31 lists it under `plan.md` **Parked**.
- `plan.md` 2.3 verifies persistence end to end in Expo Go.
