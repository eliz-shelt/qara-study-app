/**
 * One run of text inside a discussion-plan paragraph or list item.
 */
export type DiscussionInline =
  | { readonly kind: "text"; readonly text: string }
  | { readonly kind: "strong"; readonly text: string }
  | { readonly kind: "emphasis"; readonly text: string };

/**
 * A block the facilitate screen and the PDF both render.
 */
export type DiscussionBlock =
  | {
      readonly kind: "paragraph";
      readonly inlines: readonly DiscussionInline[];
    }
  | {
      readonly kind: "list";
      readonly ordered: boolean;
      readonly items: readonly (readonly DiscussionInline[])[];
    };

/**
 * Turns the model's markdown into paragraphs and lists. Bold and italics
 * stay inside those blocks. Anything this subset does not recognize stays
 * visible as text.
 *
 * @param markdown - Draft text from the model.
 * @returns Blocks in source order.
 */
export function parseDiscussionMarkdown(
  markdown: string,
): readonly DiscussionBlock[] {
  const blocks: DiscussionBlock[] = [];
  let paragraph: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;

  const flushParagraph = (): void => {
    if (paragraph.length === 0) {
      return;
    }
    blocks.push({
      kind: "paragraph",
      inlines: parseInlines(paragraph.join(" ")),
    });
    paragraph = [];
  };

  const flushList = (): void => {
    if (list === null) {
      return;
    }
    blocks.push({
      kind: "list",
      ordered: list.ordered,
      items: list.items.map((item) => parseInlines(item)),
    });
    list = null;
  };

  for (const line of markdown.replaceAll("\r\n", "\n").split("\n")) {
    const trimmed = line.trim();
    if (trimmed.length === 0) {
      flushParagraph();
      flushList();
      continue;
    }
    const item = listItem(trimmed);
    if (item) {
      flushParagraph();
      if (list !== null && list.ordered !== item.ordered) {
        flushList();
      }
      list = list ?? { ordered: item.ordered, items: [] };
      list.items.push(item.text);
      continue;
    }
    flushList();
    paragraph.push(trimmed);
  }
  flushParagraph();
  flushList();
  return blocks;
}

/**
 * A printable document for the current draft. Member text is escaped.
 *
 * @param markdown - Draft text from the model.
 * @returns An HTML document.
 */
export function discussionPlanDocumentHtml(markdown: string): string {
  const body = parseDiscussionMarkdown(markdown).map(blockHtml).join("");
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Draft discussion plan</title><style>body{font-family:Georgia,serif;line-height:1.5;padding:24px;color:black}h1{font-size:1.4rem}p,li{margin:0 0 0.75rem}</style></head><body><h1>Draft discussion plan</h1>${body}</body></html>`;
}

/**
 * A bullet or numbered line, or null when the line is ordinary text.
 *
 * @param line - One trimmed source line.
 * @returns The item text and whether the list is ordered.
 */
function listItem(
  line: string,
): { readonly ordered: boolean; readonly text: string } | null {
  const ordered = /^(\d+)\.\s+([\s\S]+)$/.exec(line);
  if (ordered?.[2]) {
    return { ordered: true, text: ordered[2] };
  }
  if (line.startsWith("- ")) {
    return { ordered: false, text: line.slice(2) };
  }
  if (line.startsWith("* ") && !line.startsWith("**")) {
    return { ordered: false, text: line.slice(2) };
  }
  return null;
}

/**
 * Splits `**strong**` and `*emphasis*` out of one paragraph or list item.
 *
 * @param source - Text with markdown markers.
 * @returns Inline runs.
 */
function parseInlines(source: string): readonly DiscussionInline[] {
  const inlines: DiscussionInline[] = [];
  let plain = "";
  let index = 0;

  const pushPlain = (): void => {
    if (plain.length === 0) {
      return;
    }
    inlines.push({ kind: "text", text: plain });
    plain = "";
  };

  while (index < source.length) {
    if (source.startsWith("**", index)) {
      const end = source.indexOf("**", index + 2);
      if (end !== -1) {
        pushPlain();
        inlines.push({ kind: "strong", text: source.slice(index + 2, end) });
        index = end + 2;
        continue;
      }
    }
    if (source[index] === "*" && !source.startsWith("**", index)) {
      const end = source.indexOf("*", index + 1);
      const body = end === -1 ? "" : source.slice(index + 1, end);
      if (end !== -1 && body.length > 0 && !body.includes("*")) {
        pushPlain();
        inlines.push({ kind: "emphasis", text: body });
        index = end + 1;
        continue;
      }
    }
    plain += source[index];
    index += 1;
  }
  pushPlain();
  return inlines;
}

/**
 * @param block - One parsed block.
 * @returns HTML for that block.
 */
function blockHtml(block: DiscussionBlock): string {
  if (block.kind === "paragraph") {
    return `<p>${inlinesHtml(block.inlines)}</p>`;
  }
  const tag = block.ordered ? "ol" : "ul";
  const items = block.items
    .map((item) => `<li>${inlinesHtml(item)}</li>`)
    .join("");
  return `<${tag}>${items}</${tag}>`;
}

/**
 * @param inlines - Runs inside one paragraph or list item.
 * @returns Escaped HTML.
 */
function inlinesHtml(inlines: readonly DiscussionInline[]): string {
  return inlines
    .map((inline) => {
      const text = escapeHtml(inline.text);
      if (inline.kind === "strong") {
        return `<strong>${text}</strong>`;
      }
      if (inline.kind === "emphasis") {
        return `<em>${text}</em>`;
      }
      return text;
    })
    .join("");
}

/**
 * @param value - Text that may contain markup characters.
 * @returns Text safe to place in HTML.
 */
function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
