import { useRef, useState } from "react";
import {
  Modal,
  Pressable,
  Text,
  useWindowDimensions,
  View,
} from "react-native";

import { Button } from "../../components/button";
import { hintCopy, type HintId } from "./model/guides";

/**
 * Props for the help menu on one screen.
 */
export type HelpMenuProps = {
  /** Help for this screen, in menu order. An empty list renders nothing. */
  readonly ids: readonly HintId[];
};

/**
 * Where the menu opens, in window coordinates, just under Help.
 */
type HelpAnchor = {
  /** Distance from the window's right edge to the menu's right edge. */
  readonly right: number;
  /** Top edge of the menu, at the bottom of the Help control. */
  readonly y: number;
};

/**
 * A host view that can report its window position.
 */
type MeasuredNode = {
  /** Reports the view's origin and size in window coordinates. */
  measureInWindow: (
    callback: (x: number, y: number, width: number, height: number) => void,
  ) => void;
};

/**
 * Keeps the Help control so the menu can open under it.
 *
 * @param node - The host view, or null when it unmounts.
 * @param store - Where the view is kept.
 */
function rememberHelp(
  node: unknown,
  store: { current: MeasuredNode | null },
): void {
  store.current = node as MeasuredNode | null;
}

/**
 * Help at the top right. It opens this screen's explanations.
 * Choosing one shows that sentence. Help again, or a press outside, closes it.
 *
 * @param props - The explanations for this screen.
 * @param props.ids - Help entries, in menu order.
 */
export function HelpMenu({ ids }: HelpMenuProps) {
  const { width: windowWidth } = useWindowDimensions();
  const anchorRef = useRef<MeasuredNode | null>(null);
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<HelpAnchor>({ right: 0, y: 0 });
  const [chosen, setChosen] = useState<HintId | null>(null);

  if (ids.length === 0) {
    return null;
  }

  /**
   * Opens the menu under Help, aligned to its right edge, or closes it.
   */
  function onToggle(): void {
    if (open) {
      setOpen(false);
      setChosen(null);
      return;
    }
    const node = anchorRef.current;
    if (node === null) {
      return;
    }
    node.measureInWindow((x, y, width, height) => {
      setAnchor({
        right: Math.max(0, windowWidth - (x + width)),
        y: y + height,
      });
      setChosen(null);
      setOpen(true);
    });
  }

  /**
   * Closes the menu without choosing an explanation.
   */
  function onClose(): void {
    setOpen(false);
    setChosen(null);
  }

  /**
   * Shows one explanation, or hides it when it is already showing.
   *
   * @param id - The menu entry the person pressed.
   */
  function onChoose(id: HintId): void {
    setChosen((current) => (current === id ? null : id));
  }

  return (
    <View
      ref={(node) => {
        rememberHelp(node, anchorRef);
      }}
      collapsable={false}
    >
      <Button expanded={open} label="Help" onPress={onToggle} />
      <Modal
        animationType="none"
        onRequestClose={onClose}
        transparent
        visible={open}
      >
        <View className="flex-1">
          <Pressable
            accessibilityLabel="Close help"
            className="absolute bottom-0 left-0 right-0 top-0"
            onPress={onClose}
          />
          <View
            className="absolute z-10 w-72 gap-sm rounded-md border border-line bg-background p-sm"
            style={{ right: anchor.right, top: anchor.y }}
          >
            {ids.map((id) => {
              const copy = hintCopy(id);
              const selected = chosen === id;
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: selected }}
                  className="w-full gap-xs rounded-md border border-line bg-background px-md py-md"
                  key={id}
                  onPress={() => {
                    onChoose(id);
                  }}
                >
                  <Text className="text-left text-body text-accent">
                    {copy.label}
                  </Text>
                  {selected ? (
                    <Text className="text-left text-body text-foreground">
                      {copy.text}
                    </Text>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      </Modal>
    </View>
  );
}
