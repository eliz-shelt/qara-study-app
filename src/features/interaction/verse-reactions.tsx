import { Image, Pressable, Text, View } from "react-native";

import { REACTION_CHOICES, reactionButtonLabel } from "./model/verse-reactions";
import type { ReactionTotals, ReactionType } from "./model/verse-reactions";

const REACTION_ICONS: Record<ReactionType, number> = {
  happy: require("../../../assets/reactions/happy.png") as number,
  sad: require("../../../assets/reactions/sad.png") as number,
  angry: require("../../../assets/reactions/angry.png") as number,
  confused: require("../../../assets/reactions/confused.png") as number,
  curious: require("../../../assets/reactions/curious.png") as number,
};

/**
 * The five reactions for one verse, with counts and the caller's own choice.
 */
export function VerseReactions({
  totals,
  ownType,
  disabled,
  onChoose,
}: {
  /** How many reactions of each type this verse has. */
  readonly totals: ReactionTotals;
  /** The caller's type on this verse, or null. */
  readonly ownType: ReactionType | null;
  /** True while a save is in flight. */
  readonly disabled: boolean;
  /** Sets or clears one type on this verse. */
  readonly onChoose: (type: ReactionType) => void;
}) {
  return (
    <View className="flex-row flex-wrap gap-xs">
      {REACTION_CHOICES.map((choice) => {
        const count = totals[choice.type];
        const mine = ownType === choice.type;
        const label = reactionButtonLabel(choice, count);
        return (
          <Pressable
            accessibilityLabel={label}
            accessibilityRole="button"
            accessibilityState={{ disabled, selected: mine }}
            className={`flex-row items-center gap-xs rounded-sm border px-sm py-sm ${
              mine ? "border-accent bg-accent" : "border-line bg-background"
            }`}
            disabled={disabled}
            key={choice.type}
            onPress={() => {
              onChoose(choice.type);
            }}
          >
            <ReactionIcon type={choice.type} />
            <Text
              className={`shrink text-caption ${mine ? "text-accent-foreground" : "text-foreground"}`}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Counts already on a verse, without the controls for adding one.
 * Types nobody has used are left out.
 *
 * @param props - The verse totals.
 * @param props.totals - How many reactions of each type this verse has.
 * @returns The used types, or null when every count is zero.
 */
export function ReactionSummary({
  totals,
}: {
  readonly totals: ReactionTotals;
}) {
  const used = REACTION_CHOICES.filter((choice) => totals[choice.type] > 0);
  if (used.length === 0) {
    return null;
  }
  return (
    <View className="flex-row flex-wrap gap-sm">
      {used.map((choice) => (
        <View className="flex-row items-center gap-xs" key={choice.type}>
          <ReactionIcon type={choice.type} />
          <Text className="text-caption text-foreground">
            {reactionButtonLabel(choice, totals[choice.type])}
          </Text>
        </View>
      ))}
    </View>
  );
}

/**
 * One reaction drawing. The accessible name lives on the control beside it.
 *
 * @param props - The reaction type.
 * @param props.type - Which drawing to show.
 */
function ReactionIcon({ type }: { readonly type: ReactionType }) {
  return (
    <View className="h-xl w-xl">
      <Image
        accessibilityElementsHidden
        accessible={false}
        importantForAccessibility="no-hide-descendants"
        resizeMode="contain"
        source={REACTION_ICONS[type]}
        style={{ width: "100%", height: "100%" }}
      />
    </View>
  );
}
