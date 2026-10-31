import {
  readAgeCases,
  readCommittedAgeTestSql,
  renderAgeTestSql,
} from "../../scripts/age-test-sql.cjs";

describe("age test SQL generator", () => {
  it("renders three assertions per case", () => {
    const sql = renderAgeTestSql([
      {
        birthdate: "2008-10-22",
        today: "2026-10-22",
        isTeen: false,
        isAdult: true,
        canJoin: true,
      },
    ]);

    expect(sql).toContain("select plan(3);");
    expect(sql).toContain(
      "select is(private.is_adult_on('2008-10-22'::date, '2026-10-22'::date), true, 'born 2008-10-22, on 2026-10-22: isAdult');",
    );
  });

  it("rejects a date that is not YYYY-MM-DD", () => {
    expect(() =>
      renderAgeTestSql([
        {
          birthdate: "2008-10-22'; drop table x; --",
          today: "2026-10-22",
          isTeen: false,
          isAdult: true,
          canJoin: true,
        },
      ]),
    ).toThrow("Age case date must be YYYY-MM-DD");
  });

  it("matches the committed supabase/tests/age.test.sql", () => {
    expect(readCommittedAgeTestSql()).toBe(renderAgeTestSql(readAgeCases()));
  });
});
