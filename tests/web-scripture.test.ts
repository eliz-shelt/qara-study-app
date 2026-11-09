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
        text: "but I hope to see you soon. Then we will speak face to face.",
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
