import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { Text, View } from "react-native";

import {
  disciplinePath,
  findAvailableDiscipline,
  findPractice,
  PRACTICES_MESSAGES,
  PRACTICES_PATH,
} from "../../../../src/features/practices/model/practices";
import type { Practice } from "../../../../src/features/practices/model/practices";
import { PracticesFrame } from "../../../../src/features/practices/practices-frame";
import { TagChip } from "../../../../src/features/practices/tag-chip";
import { readRequiredParam } from "../../../../src/lib/route-params";

/**
 * One practice at `/practices/[disciplineId]/[practiceId]`. Shows its tags,
 * then its text. Back opens the discipline.
 */
export default function PracticeScreen() {
  const params = useLocalSearchParams<{
    disciplineId: string;
    practiceId: string;
  }>();
  const disciplineId = readRequiredParam(params.disciplineId);
  const practiceId = readRequiredParam(params.practiceId);
  const discipline = disciplineId.ok
    ? findAvailableDiscipline(disciplineId.value)
    : null;
  const practice =
    discipline !== null && practiceId.ok
      ? findPractice(discipline.id, practiceId.value)
      : null;
  const router = useRouter();

  /** Returns to the discipline, or to Practices when the discipline is unknown. */
  function onBack(): void {
    const href: unknown =
      discipline === null ? PRACTICES_PATH : disciplinePath(discipline.id);
    router.replace(href as Href);
  }

  if (practice === null) {
    return (
      <PracticesFrame onBack={onBack} title="Practice">
        <Text className="text-body text-foreground">
          {PRACTICES_MESSAGES.practiceUnavailable}
        </Text>
      </PracticesFrame>
    );
  }

  return (
    <PracticesFrame onBack={onBack} title={practice.name}>
      <PracticeTags tags={practice.tags} />
      {practice.content.map((block, index) =>
        // Blocks are static and never reorder, so the index is a stable key.
        block.kind === "heading" ? (
          <Text
            accessibilityRole="header"
            className="mt-sm text-body font-bold text-foreground"
            key={index}
          >
            {block.text}
          </Text>
        ) : (
          <Text className="text-body text-foreground" key={index}>
            {block.text}
          </Text>
        ),
      )}
    </PracticesFrame>
  );
}

/**
 * The practice's tags as a wrapping row. Renders nothing when it has none.
 */
function PracticeTags({ tags }: { readonly tags: Practice["tags"] }) {
  if (tags.length === 0) {
    return null;
  }
  return (
    <View
      accessibilityLabel={`Tags: ${tags.join(", ")}`}
      className="flex-row flex-wrap justify-center gap-xs"
    >
      {tags.map((tag) => (
        <TagChip key={tag} tag={tag} />
      ))}
    </View>
  );
}
