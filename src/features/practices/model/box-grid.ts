/**
 * Narrowest a grid box may be at the default text size, in layout units.
 * Larger text widens this so names still fit.
 */
export const MIN_BOX_WIDTH = 160;

/**
 * Most columns a grid shows, so boxes stay a consistent size on wide windows
 * whether a grid holds one box or many.
 */
export const MAX_COLUMNS = 3;

/**
 * Width divided by height for every grid box.
 */
export const BOX_ASPECT_RATIO = 4 / 3;

/**
 * Input to {@link gridColumnCount}.
 */
export type GridColumnInput = {
  /** Measured width of the grid. */
  readonly width: number;
  /** Text scale from the device or browser. 1 is the default size. */
  readonly fontScale?: number;
};

/**
 * How many equal columns fit in the grid, from one up to {@link MAX_COLUMNS}.
 */
export function gridColumnCount({
  width,
  fontScale = 1,
}: GridColumnInput): number {
  const minWidth = MIN_BOX_WIDTH * Math.max(fontScale, 1);
  const fitting = Math.floor(width / minWidth);
  return Math.max(1, Math.min(fitting, MAX_COLUMNS));
}
