import { useState, type ReactNode } from "react";
import { useWindowDimensions, View } from "react-native";

import { gridLayout } from "./model/box-grid";

/**
 * Props for {@link BoxGrid}.
 */
export type BoxGridProps<Item> = {
  /** One box per item, in order. */
  readonly items: readonly Item[];
  /** Stable React key for an item. */
  readonly itemKey: (item: Item) => string;
  /** Draws one box. It should fill its cell. */
  readonly renderItem: (item: Item) => ReactNode;
};

/**
 * Equal square boxes in centered rows. The column count and box size follow
 * the grid's width and the text size, so the grid reflows as the window
 * resizes. Sizes are set from the measured width because a percentage width
 * with an aspect ratio stretches on web.
 */
export function BoxGrid<Item>({
  items,
  itemKey,
  renderItem,
}: BoxGridProps<Item>) {
  const { fontScale } = useWindowDimensions();
  const [width, setWidth] = useState(0);
  const { boxSize } = gridLayout({ width, fontScale });

  return (
    <View
      className="w-full flex-row flex-wrap justify-center"
      onLayout={(event) => {
        setWidth(event.nativeEvent.layout.width);
      }}
    >
      {width > 0
        ? items.map((item) => (
            <View
              className="p-xs"
              key={itemKey(item)}
              style={{ width: boxSize, height: boxSize }}
            >
              {renderItem(item)}
            </View>
          ))
        : null}
    </View>
  );
}
