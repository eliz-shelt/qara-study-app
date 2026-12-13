import {
  gridLayout,
  MAX_BOX_SIZE,
  MAX_COLUMNS,
  MIN_BOX_SIZE,
} from "../../../src/features/practices/model/box-grid";

describe("gridLayout", () => {
  it.each([
    [0, 1],
    [MIN_BOX_SIZE - 1, 1],
    [MIN_BOX_SIZE * 2, 2],
    [MIN_BOX_SIZE * 3 - 1, 2],
    [MIN_BOX_SIZE * 3, 3],
  ])("fits columns in width %d as %d", (width, columns) => {
    expect(gridLayout({ width }).columns).toBe(columns);
  });

  it("never makes more than the maximum columns", () => {
    expect(gridLayout({ width: MIN_BOX_SIZE * 10 }).columns).toBe(MAX_COLUMNS);
  });

  it("splits the width evenly, rounded down, under the maximum size", () => {
    expect(gridLayout({ width: 500 })).toEqual({ columns: 3, boxSize: 166 });
  });

  it("caps the box size on wide grids", () => {
    expect(gridLayout({ width: 2000 })).toEqual({
      columns: MAX_COLUMNS,
      boxSize: MAX_BOX_SIZE,
    });
  });

  it("uses fewer, larger boxes when text is larger", () => {
    expect(gridLayout({ width: MIN_BOX_SIZE * 3, fontScale: 2 })).toEqual({
      columns: 1,
      boxSize: MAX_BOX_SIZE * 2,
    });
  });

  it("does not shrink boxes when text is smaller than default", () => {
    expect(gridLayout({ width: 2000, fontScale: 0.5 }).boxSize).toBe(
      MAX_BOX_SIZE,
    );
  });
});
