import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";

import { TextField } from "../../../../src/components/text-field";
import {
  filterByTags,
  findAvailableDiscipline,
  isTagSelected,
  PRACTICES_MESSAGES,
  PRACTICES_PATH,
  practicePath,
  practicesInDiscipline,
  searchPractices,
  toggleTag,
  uniqueTags,
} from "../../../../src/features/practices/model/practices";
import type {
  Discipline,
  Practice,
} from "../../../../src/features/practices/model/practices";
import { BoxGrid } from "../../../../src/features/practices/box-grid";
import { PracticeBox } from "../../../../src/features/practices/practice-box";
import { PracticesFrame } from "../../../../src/features/practices/practices-frame";
import { TagChip } from "../../../../src/features/practices/tag-chip";
import { readRequiredParam } from "../../../../src/lib/route-params";

/**
 * One discipline at `/practices/[disciplineId]`. A search field filters its
 * practices by name or tag. Back opens Practices.
 */
export default function DisciplineScreen() {
  const params = useLocalSearchParams<{ disciplineId: string }>();
  const disciplineId = readRequiredParam(params.disciplineId);
  const discipline = disciplineId.ok
    ? findAvailableDiscipline(disciplineId.value)
    : null;
  const router = useRouter();

  /** Returns to the Practices home. */
  function onBack(): void {
    const href: unknown = PRACTICES_PATH;
    router.replace(href as Href);
  }

  if (discipline === null) {
    return (
      <PracticesFrame onBack={onBack} title="Practices">
        <Text className="text-body text-foreground">
          {PRACTICES_MESSAGES.disciplineUnavailable}
        </Text>
      </PracticesFrame>
    );
  }

  return (
    <PracticesFrame onBack={onBack} title={discipline.name} wide>
      <PracticeSearch discipline={discipline} />
    </PracticesFrame>
  );
}

/**
 * Search field and tag filter, then a box for each practice that has every
 * selected tag and matches the search.
 */
function PracticeSearch({ discipline }: { readonly discipline: Discipline }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [selectedTags, setSelectedTags] = useState<readonly string[]>([]);
  const practices = practicesInDiscipline(discipline.id);
  const matches = searchPractices(filterByTags(practices, selectedTags), query);

  /** Opens one practice. */
  function onOpen(practice: Practice): void {
    const href: unknown = practicePath(practice);
    router.push(href as Href);
  }

  return (
    <>
      <TextField
        label={PRACTICES_MESSAGES.searchLabel}
        onChangeText={setQuery}
        placeholder={PRACTICES_MESSAGES.searchPlaceholder}
        value={query}
      />
      <TagFilter
        onToggle={(tag) => {
          setSelectedTags((current) => toggleTag(current, tag));
        }}
        selected={selectedTags}
        tags={uniqueTags(practices)}
      />
      {matches.length === 0 ? (
        <Text
          accessibilityLiveRegion="polite"
          className="text-center text-body text-muted"
        >
          {PRACTICES_MESSAGES.noMatches}
        </Text>
      ) : (
        <BoxGrid
          itemKey={(practice) => practice.id}
          items={matches}
          renderItem={(practice) => (
            <PracticeBox
              fill
              onPress={() => {
                onOpen(practice);
              }}
              title={practice.name}
            />
          )}
        />
      )}
    </>
  );
}

/**
 * Every tag in this discipline as a toggle, wrapping across lines.
 * Renders nothing when no practice has a tag.
 */
function TagFilter({
  tags,
  selected,
  onToggle,
}: {
  readonly tags: readonly string[];
  readonly selected: readonly string[];
  readonly onToggle: (tag: string) => void;
}) {
  if (tags.length === 0) {
    return null;
  }
  return (
    <View
      accessibilityLabel={PRACTICES_MESSAGES.tagFilterLabel}
      className="flex-row flex-wrap gap-xs"
    >
      {tags.map((tag) => (
        <TagChip
          key={tag}
          onPress={() => {
            onToggle(tag);
          }}
          selected={isTagSelected(selected, tag)}
          tag={tag}
        />
      ))}
    </View>
  );
}
