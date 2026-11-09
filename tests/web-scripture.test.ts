import {
  alignWebVerses,
  encodeVerseRef,
  loadHelloAoBooks,
  plainVerseText,
  readBookData,
} from "../scripts/web-scripture.cjs";

describe("World English Bible alignment", () => {
  it("collapses line breaks into one plain line", () => {
    expect(plainVerseText("Line one.\nLine two.")).toBe("Line one. Line two.");
  });

  it("stores the Romans doxology at 16:25-27", () => {
    const romansCounts = [
      32, 29, 31, 25, 21, 23, 25, 39, 33, 21, 36, 21, 14, 23, 33, 27,
    ];
    const aligned = alignWebVerses(
      [
        {
          name: "Romans",
          chapters: [
            {
              number: 14,
              verses: [
                { number: 24, text: "Doxology one." },
                { number: 25, text: "Doxology two." },
                { number: 26, text: "Doxology three." },
              ],
            },
            {
              number: 16,
              verses: [
                { number: 24, text: "The grace benediction." },
                { number: 25, text: "" },
              ],
            },
          ],
        },
      ],
      [["Romans", romansCounts]],
    );

    expect(aligned.rows).toEqual(
      expect.arrayContaining([
        {
          verseRef: encodeVerseRef(1, 16, 25),
          text: "Doxology one.",
        },
        {
          verseRef: encodeVerseRef(1, 16, 26),
          text: "Doxology two.",
        },
        {
          verseRef: encodeVerseRef(1, 16, 27),
          text: "Doxology three.",
        },
        {
          verseRef: encodeVerseRef(1, 16, 24),
          text: "The grace benediction.",
        },
      ]),
    );
    expect(
      aligned.rows.some((row) => row.verseRef === encodeVerseRef(1, 14, 24)),
    ).toBe(false);
    expect(aligned.missing).not.toContain("Romans 16:25");
    expect(aligned.missing).toContain("Romans 14:1");
  });

  it("splits 3 John 14 into verses 14 and 15", () => {
    const text =
      "but I hope to see you soon. Then we will speak face to face.\nPeace be to you. The friends greet you. Greet the friends by name.";
    const aligned = alignWebVerses(
      [
        {
          name: "3 John",
          chapters: [
            {
              number: 1,
              verses: [{ number: 14, text, splitAt: 61 }],
            },
          ],
        },
      ],
      [["3 John", [15]]],
    );

    expect(aligned.rows).toEqual([
      {
        verseRef: encodeVerseRef(1, 1, 14),
        text: "but I hope to see you soon. Then we will speak face to face.\n",
      },
      {
        verseRef: encodeVerseRef(1, 1, 15),
        text: "Peace be to you. The friends greet you. Greet the friends by name.",
      },
    ]);
  });

  it("reports a verse the source leaves empty", () => {
    const aligned = alignWebVerses(
      [
        {
          name: "Luke",
          chapters: [
            {
              number: 1,
              verses: [
                { number: 1, text: "Present." },
                { number: 2, text: "   " },
              ],
            },
          ],
        },
      ],
      [["Luke", [2]]],
    );

    expect(aligned.rows).toEqual([
      { verseRef: encodeVerseRef(1, 1, 1), text: "Present." },
    ]);
    expect(aligned.missing).toEqual(["Luke 1:2"]);
  });

  it("rejects a source verse our verse numbers cannot hold", () => {
    expect(() =>
      alignWebVerses(
        [
          {
            name: "Obadiah",
            chapters: [
              {
                number: 1,
                verses: [{ number: 22, text: "Extra." }],
              },
            ],
          },
        ],
        [["Obadiah", [21]]],
      ),
    ).toThrow("does not fit our verse numbers");
  });

  it("keeps a space where a footnote marker sat", () => {
    const books = loadHelloAoBooks({
      books: [
        {
          id: "GEN",
          commonName: "Genesis",
          order: 1,
          chapters: [
            {
              chapter: {
                number: 1,
                content: [
                  {
                    type: "verse",
                    number: 1,
                    content: [
                      "In the beginning, God",
                      { noteId: 0 },
                      "created the heavens and the earth.",
                    ],
                  },
                ],
              },
            },
          ],
        },
      ],
    });
    const aligned = alignWebVerses(books, [["Genesis", [1]]]);

    expect(aligned.rows[0]?.text).toBe(
      "In the beginning, God created the heavens and the earth.",
    );
  });

  it("keeps a psalm acrostic label on the verse that carries it", () => {
    const books = loadHelloAoBooks({
      books: [
        {
          id: "PSA",
          commonName: "Psalms",
          order: 19,
          chapters: [
            {
              chapter: {
                number: 1,
                content: [
                  {
                    type: "verse",
                    number: 1,
                    content: [
                      { text: "I will observe your statutes.", poem: 1 },
                      { text: "Don’t utterly forsake me.", poem: 2 },
                      { text: "BETH", descriptive: true },
                    ],
                  },
                ],
              },
            },
          ],
        },
      ],
    });
    const aligned = alignWebVerses(books, [["Psalms", [1]]]);

    expect(aligned.rows[0]?.text).toBe(
      "I will observe your statutes.\nDon’t utterly forsake me.BETH",
    );
  });

  it("stores a following paragraph break on the preceding verse", () => {
    const books = loadHelloAoBooks({
      books: [
        {
          id: "JHN",
          commonName: "John",
          order: 43,
          chapters: [
            {
              chapter: {
                number: 1,
                content: [
                  { type: "line_break", paragraph: "p" },
                  { type: "verse", number: 1, text: "In the beginning." },
                  { type: "line_break", paragraph: "p" },
                  {
                    type: "verse",
                    number: 2,
                    text: "The same was in the beginning.",
                  },
                ],
              },
            },
          ],
        },
      ],
    });
    const aligned = alignWebVerses(books, [["John", [2]]]);

    expect(aligned.rows).toEqual([
      {
        verseRef: encodeVerseRef(1, 1, 1),
        text: "In the beginning.\n\n",
      },
      {
        verseRef: encodeVerseRef(1, 1, 2),
        text: "The same was in the beginning.",
      },
    ]);
  });

  it("stores the next poetry line's break on the preceding verse", () => {
    const books = loadHelloAoBooks({
      books: [
        {
          id: "PSA",
          commonName: "Psalms",
          order: 19,
          chapters: [
            {
              chapter: {
                number: 1,
                content: [
                  { type: "verse", number: 1, text: "Yahweh is my shepherd." },
                  {
                    type: "verse",
                    number: 2,
                    content: [
                      {
                        text: "He makes me lie down in green pastures.",
                        poem: 1,
                      },
                    ],
                  },
                ],
              },
            },
          ],
        },
      ],
    });
    const aligned = alignWebVerses(books, [["Psalms", [2]]]);

    expect(aligned.rows.map((row) => row.text)).toEqual([
      "Yahweh is my shepherd.\n",
      "He makes me lie down in green pastures.",
    ]);
  });

  it("keeps a poetry line inside the verse", () => {
    const books = loadHelloAoBooks({
      books: [
        {
          id: "PSA",
          commonName: "Psalms",
          order: 19,
          chapters: [
            {
              chapter: {
                number: 1,
                content: [
                  {
                    type: "verse",
                    number: 1,
                    content: [
                      { text: "Yahweh is my shepherd;", poem: 1 },
                      { text: "I shall lack nothing.", poem: 2 },
                    ],
                  },
                ],
              },
            },
          ],
        },
      ],
    });
    const aligned = alignWebVerses(books, [["Psalms", [1]]]);

    expect(aligned.rows).toEqual([
      {
        verseRef: encodeVerseRef(1, 1, 1),
        text: "Yahweh is my shepherd;\nI shall lack nothing.",
      },
    ]);
  });

  it("reads the 3 John split from the helloao document", () => {
    const books = loadHelloAoBooks({
      books: [
        {
          id: "3JN",
          commonName: "3 John",
          order: 64,
          chapters: [
            {
              chapter: {
                number: 1,
                content: [
                  {
                    type: "verse",
                    number: 14,
                    text: "Face to face.\nPeace be to you.",
                    paragraphs: [{ offset: 14 }],
                  },
                ],
              },
            },
          ],
        },
      ],
    });

    expect(books[0]?.chapters[0]?.verses[0]?.splitAt).toBe(14);
  });

  it("reads John as book 43 from the versification module", () => {
    const bookData = readBookData();

    expect(bookData[42]?.[0]).toBe("John");
    expect(bookData[42]?.[1][0]).toBe(51);
    expect(encodeVerseRef(43, 1, 1)).toBe(43_001_001);
  });
});
