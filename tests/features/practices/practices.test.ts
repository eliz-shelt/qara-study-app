import {
  DISCIPLINES,
  disciplinePath,
  filterByTags,
  findAvailableDiscipline,
  findPractice,
  isTagSelected,
  PRACTICES,
  practicePath,
  practicesInDiscipline,
  searchPractices,
  toggleTag,
  uniqueTags,
} from "../../../src/features/practices/model/practices";
import type { Practice } from "../../../src/features/practices/model/practices";

const LECTIO: Practice = {
  id: "lectio",
  disciplineId: "prayer",
  name: "Lectio Divina",
  tags: ["Scripture", "Listening"],
  content: [],
};

const EXAMEN: Practice = {
  id: "examen",
  disciplineId: "prayer",
  name: "Examen",
  tags: ["Evening", "Reflection"],
  content: [],
};

const PSALMS: Practice = {
  id: "psalms",
  disciplineId: "worship",
  name: "Singing the Psalms",
  tags: ["Scripture"],
  content: [],
};

describe("DISCIPLINES", () => {
  it("lists Prayer, Bible Reading, and Worship in order", () => {
    expect(DISCIPLINES.map((discipline) => discipline.name)).toEqual([
      "Prayer",
      "Bible Reading",
      "Worship",
    ]);
  });

  it("opens only Prayer", () => {
    expect(
      DISCIPLINES.filter((discipline) => discipline.available).map(
        (discipline) => discipline.id,
      ),
    ).toEqual(["prayer"]);
  });
});

describe("PRACTICES", () => {
  it("puts SIFT and ACTS under Prayer", () => {
    expect(practicesInDiscipline("prayer").map((p) => p.name)).toEqual([
      "SIFT",
      "ACTS",
    ]);
  });

  it("keeps practice ids unique within a discipline", () => {
    const keys = PRACTICES.map((p) => `${p.disciplineId}/${p.id}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("only uses disciplines that exist", () => {
    const ids = DISCIPLINES.map((discipline) => discipline.id);
    for (const practice of PRACTICES) {
      expect(ids).toContain(practice.disciplineId);
    }
  });
});

describe("findAvailableDiscipline", () => {
  it("finds an available discipline", () => {
    expect(findAvailableDiscipline("prayer")?.name).toBe("Prayer");
  });

  it.each(["bible-reading", "worship", "fasting", ""])(
    "returns null for %s",
    (id) => {
      expect(findAvailableDiscipline(id)).toBeNull();
    },
  );
});

describe("practicesInDiscipline", () => {
  it("keeps only that discipline's practices, in order", () => {
    expect(practicesInDiscipline("prayer", [LECTIO, PSALMS, EXAMEN])).toEqual([
      LECTIO,
      EXAMEN,
    ]);
  });

  it("returns an empty list for a discipline with no practices", () => {
    expect(practicesInDiscipline("fasting", [LECTIO])).toEqual([]);
  });
});

describe("findPractice", () => {
  const all = [LECTIO, EXAMEN, PSALMS];

  it("finds a practice by discipline and id", () => {
    expect(findPractice("prayer", "examen", all)).toBe(EXAMEN);
  });

  it("returns null when the practice belongs to another discipline", () => {
    expect(findPractice("prayer", "psalms", all)).toBeNull();
  });

  it("returns null for an unknown id", () => {
    expect(findPractice("prayer", "unknown", all)).toBeNull();
  });
});

describe("searchPractices", () => {
  const all = [LECTIO, EXAMEN, PSALMS];

  it.each(["", "   "])("keeps every practice for %j", (query) => {
    expect(searchPractices(all, query)).toEqual(all);
  });

  it("matches part of a name, ignoring case and spaces", () => {
    expect(searchPractices(all, "  exa ")).toEqual([EXAMEN]);
  });

  it("matches any of a practice's tags", () => {
    expect(searchPractices(all, "reflect")).toEqual([EXAMEN]);
    expect(searchPractices(all, "scripture")).toEqual([LECTIO, PSALMS]);
  });

  it("returns an empty list when nothing matches", () => {
    expect(searchPractices(all, "fasting")).toEqual([]);
  });
});

describe("uniqueTags", () => {
  it("lists each tag once, A to Z", () => {
    expect(uniqueTags([LECTIO, EXAMEN, PSALMS])).toEqual([
      "Evening",
      "Listening",
      "Reflection",
      "Scripture",
    ]);
  });

  it("treats tags that differ only in case as one, keeping the first", () => {
    const lower: Practice = { ...PSALMS, tags: ["scripture"] };
    expect(uniqueTags([LECTIO, lower])).toEqual(["Listening", "Scripture"]);
  });

  it("returns an empty list when no practice has tags", () => {
    expect(uniqueTags([{ ...LECTIO, tags: [] }])).toEqual([]);
  });
});

describe("toggleTag", () => {
  it("adds a tag that is not selected", () => {
    expect(toggleTag(["Evening"], "Scripture")).toEqual([
      "Evening",
      "Scripture",
    ]);
  });

  it("removes a tag that is selected, ignoring case", () => {
    expect(toggleTag(["Evening", "Scripture"], "scripture")).toEqual([
      "Evening",
    ]);
  });
});

describe("isTagSelected", () => {
  it("ignores case", () => {
    expect(isTagSelected(["Scripture"], "SCRIPTURE")).toBe(true);
    expect(isTagSelected(["Scripture"], "Evening")).toBe(false);
  });
});

describe("filterByTags", () => {
  const all = [LECTIO, EXAMEN, PSALMS];

  it("keeps every practice when nothing is selected", () => {
    expect(filterByTags(all, [])).toEqual(all);
  });

  it("keeps practices with the one selected tag", () => {
    expect(filterByTags(all, ["Scripture"])).toEqual([LECTIO, PSALMS]);
  });

  it("requires every selected tag", () => {
    expect(filterByTags(all, ["Scripture", "Listening"])).toEqual([LECTIO]);
  });

  it("returns an empty list when no practice has all the tags", () => {
    expect(filterByTags(all, ["Scripture", "Evening"])).toEqual([]);
  });

  it("ignores case", () => {
    expect(filterByTags(all, ["evening"])).toEqual([EXAMEN]);
  });
});

describe("paths", () => {
  it("builds a discipline path", () => {
    expect(disciplinePath("prayer")).toBe("/practices/prayer");
  });

  it("builds a practice path", () => {
    expect(practicePath(EXAMEN)).toBe("/practices/prayer/examen");
  });
});
