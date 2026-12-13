/**
 * Narrowest a grid box may be at the default text size, in layout units.
 * Larger text widens this so names still fit.
 */
export const MIN_BOX_SIZE = 160;

/**
 * Widest a grid box may be at the default text size, in layout units, so
 * boxes stay modest on large windows.
 */
export const MAX_BOX_SIZE = 220;

/**
 * Most columns a grid shows, so boxes stay a consistent size on wide windows
 * whether a grid holds one box or many.
 */
export const MAX_COLUMNS = 3;

/**
 * Input to {@link gridLayout}.
 */
export type GridLayoutInput = {
  /** Measured width of the grid. */
  readonly width: number;
  /** Text scale from the device or browser. 1 is the default size. */
  readonly fontScale?: number;
};

/**
 * Column count and the side length of each square box.
 */
export type GridLayout = {
  readonly columns: number;
  readonly boxSize: number;
};

/**
 * How many equal columns fit in the grid, from one up to {@link MAX_COLUMNS},
 * and how large each square box is. A box fills its column until it reaches
 * the maximum size.
 */
export function gridLayout({
  width,
  fontScale = 1,
}: GridLayoutInput): GridLayout {
  const scale = Math.max(fontScale, 1);
  const fitting = Math.floor(width / (MIN_BOX_SIZE * scale));
  const columns = Math.max(1, Math.min(fitting, MAX_COLUMNS));
  // Rounding down keeps a full row from overflowing onto the next line.
  const boxSize = Math.floor(Math.min(width / columns, MAX_BOX_SIZE * scale));
  return { columns, boxSize };
}
