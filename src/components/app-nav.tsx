import { usePathname, useRouter, type Href } from "expo-router";
import { Pressable, Text, View } from "react-native";

import {
  activeAppNavId,
  APP_NAV_ITEMS,
} from "../features/navigation/model/app-nav";

/**
 * Signed-in menu for Studies, Practices, Activity, and Profile.
 * The current destination is underlined as well as colored.
 */
export function AppNav() {
  const pathname = usePathname();
  const router = useRouter();
  const activeId = activeAppNavId(pathname);

  return (
    <View
      accessibilityLabel="Main"
      className="min-w-0 flex-1 flex-row flex-wrap items-center justify-between gap-x-sm"
    >
      {APP_NAV_ITEMS.map((item) => {
        const selected = item.id === activeId;
        return (
          <Pressable
            accessibilityLabel={item.label}
            accessibilityRole="link"
            accessibilityState={{ selected }}
            className="grow items-center justify-center px-sm py-md"
            key={item.id}
            onPress={() => {
              const href: unknown = item.path;
              router.navigate(href as Href);
            }}
          >
            <Text
              className={`text-center text-body ${selected ? "text-accent underline" : "text-foreground"}`}
            >
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
