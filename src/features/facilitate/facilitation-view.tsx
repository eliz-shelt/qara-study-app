import { Text, View } from "react-native";

import type { FacilitationCopy } from "./model/facilitation-summary";

/**
 * Plain-language summary. The sentences come from the model.
 *
 * @param props - Copy to show.
 * @param props.copy - Sections in screen order.
 */
export function FacilitationView({
  copy,
}: {
  readonly copy: FacilitationCopy;
}) {
  return (
    <View className="gap-lg">
      {copy.sections.map((section) => (
        <View className="gap-sm" key={section.title}>
          <Text className="text-body font-bold text-foreground">
            {section.title}
          </Text>
          {section.lines.map((line, index) => (
            <Text
              className="text-body text-foreground"
              key={`${section.title}-${index}`}
              selectable
            >
              {line}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}
