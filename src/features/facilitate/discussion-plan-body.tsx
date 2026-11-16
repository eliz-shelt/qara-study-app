import { Text, View } from "react-native";

import type {
  DiscussionBlock,
  DiscussionInline,
} from "./model/discussion-markdown";
import { parseDiscussionMarkdown } from "./model/discussion-markdown";

/**
 * The draft as formatted text. Markdown markers are not shown.
 *
 * @param props - The draft to render.
 * @param props.markdown - Draft text from the model.
 */
export function DiscussionPlanBody({
  markdown,
}: {
  readonly markdown: string;
}) {
  const blocks = parseDiscussionMarkdown(markdown);
  return (
    <View className="gap-sm">
      {blocks.map((block, index) => (
        <DiscussionBlockView block={block} key={blockKey(block, index)} />
      ))}
    </View>
  );
}

/**
 * @param block - One parsed block.
 * @param index - Position in the draft.
 * @returns A stable-enough key for this render.
 */
function blockKey(block: DiscussionBlock, index: number): string {
  return `${block.kind}-${index}`;
}

/**
 * @param props - The block to render.
 * @param props.block - A paragraph or a list.
 */
function DiscussionBlockView({ block }: { readonly block: DiscussionBlock }) {
  if (block.kind === "list") {
    return (
      <View className="gap-xs">
        {block.items.map((item, index) => (
          <View className="flex-row gap-sm" key={`${index}`}>
            <Text className="text-body text-foreground">
              {block.ordered ? `${index + 1}.` : "•"}
            </Text>
            <View className="flex-1">
              <InlineText inlines={item} />
            </View>
          </View>
        ))}
      </View>
    );
  }
  return <InlineText inlines={block.inlines} />;
}

/**
 * @param props - The runs to render.
 * @param props.inlines - Text, strong, and emphasis runs.
 */
function InlineText({
  inlines,
}: {
  readonly inlines: readonly DiscussionInline[];
}) {
  return (
    <Text className="text-body text-foreground" selectable>
      {inlines.map((inline, index) => (
        <Text
          className={inlineClassName(inline.kind)}
          key={`${inline.kind}-${index}`}
        >
          {inline.text}
        </Text>
      ))}
    </Text>
  );
}

/**
 * @param kind - The inline run.
 * @returns Token classes for that run.
 */
function inlineClassName(kind: DiscussionInline["kind"]): string {
  if (kind === "strong") {
    return "text-body font-bold text-foreground";
  }
  if (kind === "emphasis") {
    return "text-body italic text-foreground";
  }
  return "text-body text-foreground";
}
