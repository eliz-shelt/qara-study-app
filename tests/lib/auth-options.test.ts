import AsyncStorage from "@react-native-async-storage/async-storage";
import type { AppStateStatus } from "react-native";

import {
  buildAuthOptions,
  registerAutoRefresh,
  type AppStateSource,
} from "../../src/lib/auth-options";

describe("buildAuthOptions", () => {
  it("uses AsyncStorage and ignores the URL on native", () => {
    const options = buildAuthOptions("ios");

    expect(options).toEqual({
      storage: AsyncStorage,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    });
  });

  it("keeps default storage and reads the URL on web", () => {
    const options = buildAuthOptions("web");

    expect(options.storage).toBeUndefined();
    expect(options.persistSession).toBe(true);
    expect(options.autoRefreshToken).toBe(true);
    expect(options.detectSessionInUrl).toBe(true);
  });
});

describe("registerAutoRefresh", () => {
  /** Builds fakes and registers auto refresh against them. */
  function setup() {
    let emit: (state: AppStateStatus) => void = () => undefined;
    const remove = jest.fn();
    const appState: AppStateSource = {
      addEventListener: jest.fn((_type, listener) => {
        emit = listener;
        return { remove };
      }),
    };
    const auth = {
      startAutoRefresh: jest.fn().mockResolvedValue(undefined),
      stopAutoRefresh: jest.fn().mockResolvedValue(undefined),
    };
    const onError = jest.fn();
    const cleanup = registerAutoRefresh(auth, appState, onError);
    return { auth, appState, remove, onError, cleanup, emit };
  }

  it("registers one listener and removes it on cleanup", () => {
    const { appState, remove, cleanup } = setup();

    expect(appState.addEventListener).toHaveBeenCalledTimes(1);
    cleanup();
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it("starts refresh when active and stops it otherwise", () => {
    const { auth, emit } = setup();

    emit("active");
    emit("background");

    expect(auth.startAutoRefresh).toHaveBeenCalledTimes(1);
    expect(auth.stopAutoRefresh).toHaveBeenCalledTimes(1);
  });

  it("reports a refresh failure", async () => {
    const { auth, onError, emit } = setup();
    const failure = new Error("offline");
    auth.startAutoRefresh.mockRejectedValue(failure);

    emit("active");
    await Promise.resolve();

    expect(onError).toHaveBeenCalledWith(failure);
  });
});
