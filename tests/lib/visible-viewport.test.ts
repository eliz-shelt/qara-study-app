import { visibleViewportBox } from "../../src/lib/visible-viewport";

describe("visibleViewportBox", () => {
  it("uses the visible area when the layout viewport is taller", () => {
    expect(visibleViewportBox({ height: 700, offsetTop: 40 }, 800)).toEqual({
      height: 700,
      offsetTop: 40,
    });
  });

  it("uses the window height when the visual viewport is missing or empty", () => {
    expect(visibleViewportBox(null, 800)).toEqual({
      height: 800,
      offsetTop: 0,
    });
    expect(visibleViewportBox({ height: 0, offsetTop: 12 }, 800)).toEqual({
      height: 800,
      offsetTop: 12,
    });
    expect(
      visibleViewportBox({ height: Number.NaN, offsetTop: 0 }, 640),
    ).toEqual({ height: 640, offsetTop: 0 });
  });

  it("ignores a negative or unusable top offset", () => {
    expect(visibleViewportBox({ height: 700, offsetTop: -20 }, 800)).toEqual({
      height: 700,
      offsetTop: 0,
    });
    expect(
      visibleViewportBox({ height: 700, offsetTop: Number.NaN }, 800),
    ).toEqual({ height: 700, offsetTop: 0 });
  });

  it("returns a zero height when neither height is usable", () => {
    expect(visibleViewportBox(null, 0)).toEqual({ height: 0, offsetTop: 0 });
    expect(visibleViewportBox(null, Number.NaN)).toEqual({
      height: 0,
      offsetTop: 0,
    });
  });
});
