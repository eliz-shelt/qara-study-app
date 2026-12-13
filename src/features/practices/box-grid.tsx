import { useState, type ReactNode } from "react";
import { useWindowDimensions, View } from "react-native";

import { BOX_ASPECT_RATIO, gridColumnCount } from "./model/box-grid";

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
 * Equal-size boxes in rows. The column count follows the grid's width and
 * the text size, so the grid reflows as the window resizes.
 */
export function BoxGrid<Item>({
  items,
  itemKey,
  renderItem,
}: BoxGridProps<Item>) {
  const { fontScale } = useWindowDimensions();
  const [width, setWidth] = useState(0);
  const columns = gridColumnCount({ width, fontScale });
  const cellWidth = `${100 / columns}%` as const;

  return (
    <View
      className="w-full flex-row flex-wrap"
      onLayout={(event) => {
        setWidth(event.nativeEvent.layout.width);
      }}
    >
      {items.map((item) => (
        <View
          className="p-xs"
          key={itemKey(item)}
          style={{ width: cellWidth, aspectRatio: BOX_ASPECT_RATIO }}
        >
          {renderItem(item)}
        </View>
      ))}
    </View>
  );
}
