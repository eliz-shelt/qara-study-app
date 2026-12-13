import {
  gridColumnCount,
  MAX_COLUMNS,
  MIN_BOX_WIDTH,
} from "../../../src/features/practices/model/box-grid";

describe("gridColumnCount", () => {
  it.each([
    [0, 1],
    [MIN_BOX_WIDTH - 1, 1],
    [MIN_BOX_WIDTH * 2, 2],
    [MIN_BOX_WIDTH * 3 - 1, 2],
    [MIN_BOX_WIDTH * 3, 3],
  ])("fits columns in width %d as %d", (width, columns) => {
    expect(gridColumnCount({ width })).toBe(columns);
  });

  it("never makes more than the maximum columns", () => {
    expect(gridColumnCount({ width: MIN_BOX_WIDTH * 10 })).toBe(MAX_COLUMNS);
  });

  it("uses fewer columns when text is larger", () => {
    expect(gridColumnCount({ width: MIN_BOX_WIDTH * 3, fontScale: 2 })).toBe(1);
  });

  it("does not add columns when text is smaller than default", () => {
    expect(gridColumnCount({ width: MIN_BOX_WIDTH * 2, fontScale: 0.5 })).toBe(
      2,
    );
  });
});
