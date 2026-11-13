import { Pressable, Text, View } from "react-native";

import {
  REACTION_CHOICES,
  REACTION_MESSAGES,
  reactionButtonLabel,
} from "./model/verse-reactions";
import type { ReactionTotals, ReactionType } from "./model/verse-reactions";

/**
 * The five reactions for one verse, with counts and the caller's own choice.
 */
export function VerseReactions({
  totals,
  ownType,
  selected,
  disabled,
  onToggleSelect,
  onChoose,
}: {
  /** How many reactions of each type this verse has. */
  readonly totals: ReactionTotals;
  /** The caller's type on this verse, or null. */
  readonly ownType: ReactionType | null;
  /** True when this verse is part of a multi-verse selection. */
  readonly selected: boolean;
  /** True while a save is in flight. */
  readonly disabled: boolean;
  /** Adds or removes this verse from the selection. */
  readonly onToggleSelect: () => void;
  /** Sets or clears one type. A multi-verse selection applies it to each verse. */
  readonly onChoose: (type: ReactionType) => void;
}) {
  return (
    <View className="gap-xs">
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled, selected }}
        disabled={disabled}
        onPress={onToggleSelect}
      >
        <Text className="text-caption text-accent">
          {selected
            ? REACTION_MESSAGES.selectedVerse
            : REACTION_MESSAGES.selectVerse}
        </Text>
      </Pressable>
      <View className="flex-row flex-wrap gap-xs">
        {REACTION_CHOICES.map((choice) => {
          const count = totals[choice.type];
          const mine = ownType === choice.type;
          return (
            <Pressable
              accessibilityLabel={
                count > 0 ? `${choice.label}, ${count}` : choice.label
              }
              accessibilityRole="button"
              accessibilityState={{ disabled, selected: mine }}
              className={`rounded-sm border px-sm py-sm ${
                mine ? "border-accent bg-accent" : "border-line bg-background"
              }`}
              disabled={disabled}
              key={choice.type}
              onPress={() => {
                onChoose(choice.type);
              }}
            >
              <Text
                className={`text-caption ${mine ? "text-accent-foreground" : "text-foreground"}`}
              >
                {reactionButtonLabel(choice, count)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
