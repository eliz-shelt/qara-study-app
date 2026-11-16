import {
  discussionPlanDocumentHtml,
  parseDiscussionMarkdown,
} from "../../../src/features/facilitate/model/discussion-markdown";

describe("parseDiscussionMarkdown", () => {
  it("renders bold and italics inside a paragraph", () => {
    const blocks = parseDiscussionMarkdown(
      "**Spend time here.** The group asked *Who is the Word?*",
    );
    expect(blocks).toEqual([
      {
        kind: "paragraph",
        inlines: [
          { kind: "strong", text: "Spend time here." },
          { kind: "text", text: " The group asked " },
          { kind: "emphasis", text: "Who is the Word?" },
        ],
      },
    ]);
  });

  it("keeps lists that follow a heading without a blank line", () => {
    const blocks = parseDiscussionMarkdown(
      "**A 30-minute sequence.**\n- Open the passage.\n- Leave the last minutes open.\n\n1. John 1:2\n2. John 1:4",
    );
    expect(blocks.map((block) => block.kind)).toEqual([
      "paragraph",
      "list",
      "list",
    ]);
    const bullets = blocks[1];
    const numbered = blocks[2];
    expect(bullets?.kind).toBe("list");
    expect(numbered?.kind).toBe("list");
    if (bullets?.kind === "list" && numbered?.kind === "list") {
      expect(bullets.ordered).toBe(false);
      expect(bullets.items[0]).toEqual([
        { kind: "text", text: "Open the passage." },
      ]);
      expect(numbered.ordered).toBe(true);
      expect(numbered.items).toHaveLength(2);
    }
  });

  it("leaves an unfinished marker as text", () => {
    expect(parseDiscussionMarkdown("**not closed")).toEqual([
      {
        kind: "paragraph",
        inlines: [{ kind: "text", text: "**not closed" }],
      },
    ]);
  });
});

describe("discussionPlanDocumentHtml", () => {
  it("escapes markup and keeps the draft label", () => {
    const html = discussionPlanDocumentHtml(
      '**Quiet stretches.** John 1:2 & <script>alert("x")</script>',
    );
    expect(html).toContain("<h1>Draft discussion plan</h1>");
    expect(html).toContain("<strong>Quiet stretches.</strong>");
    expect(html).toContain("&amp;");
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<script>");
  });
});
