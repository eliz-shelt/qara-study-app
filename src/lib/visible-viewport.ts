/**
 * The rectangle of the screen a person can see, in pixels.
 */
export type VisibleViewportBox = {
  readonly height: number;
  readonly offsetTop: number;
};

/**
 * A phone browser's layout viewport is taller than the visible area, and it
 * can sit below the top of that area. A bottom menu sized to the layout
 * viewport ends up under the toolbar.
 */
export type VisibleViewportInput = {
  readonly height: number;
  readonly offsetTop: number;
};

/**
 * The visible screen, preferring the visual viewport over the window height.
 *
 * @param visual - `window.visualViewport`, or null when it is unavailable.
 * @param innerHeight - `window.innerHeight`.
 * @returns Height and top offset. Height is 0 when neither measurement is usable.
 */
export function visibleViewportBox(
  visual: VisibleViewportInput | null,
  innerHeight: number,
): VisibleViewportBox {
  return {
    height: visibleHeight(visual?.height ?? null, innerHeight),
    offsetTop: visibleOffsetTop(visual?.offsetTop ?? 0),
  };
}

/**
 * Prefers a positive visual height, then the window height.
 *
 * @param visualHeight - `visualViewport.height`, or null.
 * @param innerHeight - `window.innerHeight`.
 */
function visibleHeight(
  visualHeight: number | null,
  innerHeight: number,
): number {
  if (
    visualHeight !== null &&
    Number.isFinite(visualHeight) &&
    visualHeight > 0
  ) {
    return visualHeight;
  }
  if (Number.isFinite(innerHeight) && innerHeight > 0) {
    return innerHeight;
  }
  return 0;
}

/**
 * Drops a negative or unusable offset. The app should not shift upward.
 *
 * @param offsetTop - `visualViewport.offsetTop`.
 */
function visibleOffsetTop(offsetTop: number): number {
  if (Number.isFinite(offsetTop) && offsetTop > 0) {
    return offsetTop;
  }
  return 0;
}
