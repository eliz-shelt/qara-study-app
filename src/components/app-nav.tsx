import { usePathname, useRouter, type Href } from "expo-router";
import { Pressable, Text, View } from "react-native";

import {
  activeAppNavId,
  APP_NAV_ITEMS,
} from "../features/navigation/model/app-nav";

/**
 * Width of the hole under the centered mark. Wider than the circle so the
 * labels do not sit on the ring.
 */
const APP_NAV_MARK_SLOT_CLASS = "w-28 shrink-0";

const NAV_MIDPOINT = Math.ceil(APP_NAV_ITEMS.length / 2);

/**
 * Signed-in menu for Studies, Practices, Activity, and Profile.
 * The current destination is underlined as well as colored.
 * A gap in the middle leaves room for the mark.
 */
export function AppNav() {
  const pathname = usePathname();
  const router = useRouter();
  const activeId = activeAppNavId(pathname);
  const leading = APP_NAV_ITEMS.slice(0, NAV_MIDPOINT);
  const trailing = APP_NAV_ITEMS.slice(NAV_MIDPOINT);

  /** Opens one menu destination without stacking a copy of the current screen. */
  function openItem(path: string): void {
    const href: unknown = path;
    router.navigate(href as Href);
  }

  return (
    <View
      accessibilityLabel="Main"
      className="min-w-0 flex-1 flex-row items-center"
    >
      <NavGroup activeId={activeId} items={leading} onOpen={openItem} />
      <View className={APP_NAV_MARK_SLOT_CLASS} />
      <NavGroup activeId={activeId} items={trailing} onOpen={openItem} />
    </View>
  );
}

/**
 * One side of the menu, Studies and Practices or Activity and Profile.
 */
function NavGroup({
  items,
  activeId,
  onOpen,
}: {
  readonly items: readonly (typeof APP_NAV_ITEMS)[number][];
  readonly activeId: ReturnType<typeof activeAppNavId>;
  readonly onOpen: (path: string) => void;
}) {
  return (
    <View className="min-w-0 flex-1 flex-row items-center">
      {items.map((item) => {
        const selected = item.id === activeId;
        return (
          <Pressable
            accessibilityLabel={item.label}
            accessibilityRole="link"
            accessibilityState={{ selected }}
            className="min-w-0 flex-1 items-center justify-center px-xs py-md sm:px-sm"
            key={item.id}
            onPress={() => {
              onOpen(item.path);
            }}
          >
            <Text
              className={`text-center text-caption sm:text-body ${selected ? "text-accent underline" : "text-foreground"}`}
            >
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
