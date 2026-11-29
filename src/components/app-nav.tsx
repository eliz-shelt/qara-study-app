import { usePathname, useRouter, type Href } from "expo-router";
import { Pressable, Text, View } from "react-native";

import {
  activeAppNavId,
  APP_NAV_ITEMS,
} from "../features/navigation/model/app-nav";

/**
 * Hole under the centered mark on a wide screen. A phone hides it so the
 * four labels share the width. Profile is the last label, and it is where
 * Sign out lives.
 */
const APP_NAV_MARK_SLOT_CLASS = "hidden w-nav-ring shrink-0 sm:flex";

const NAV_MIDPOINT = Math.ceil(APP_NAV_ITEMS.length / 2);

/**
 * Signed-in menu for Studies, Practices, Activity, and Profile.
 * The current destination is underlined as well as colored.
 * On a wide screen a gap in the middle leaves room for the mark.
 * On a phone the four labels share the bar.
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
      className="w-full min-w-0 flex-row items-center"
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
              numberOfLines={1}
            >
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
