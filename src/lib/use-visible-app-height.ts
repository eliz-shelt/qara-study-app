import { useEffect } from "react";
import { Platform } from "react-native";

import { visibleViewportBox } from "./visible-viewport";

/**
 * Pins the web app to the visible viewport so the bottom menu stays on screen.
 * Native layout already uses the window.
 */
export function useVisibleAppHeight(): void {
  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") {
      return;
    }
    const root = document.getElementById("root");
    if (root === null) {
      return;
    }

    const apply = (): void => {
      const viewport = window.visualViewport;
      const box = visibleViewportBox(
        viewport === null
          ? null
          : { height: viewport.height, offsetTop: viewport.offsetTop },
        window.innerHeight,
      );
      if (box.height <= 0) {
        return;
      }
      root.style.height = `${box.height}px`;
      root.style.marginTop = box.offsetTop > 0 ? `${box.offsetTop}px` : "";
    };

    apply();
    const viewport = window.visualViewport;
    viewport?.addEventListener("resize", apply);
    viewport?.addEventListener("scroll", apply);
    window.addEventListener("resize", apply);
    return () => {
      viewport?.removeEventListener("resize", apply);
      viewport?.removeEventListener("scroll", apply);
      window.removeEventListener("resize", apply);
      root.style.height = "";
      root.style.marginTop = "";
    };
  }, []);
}
