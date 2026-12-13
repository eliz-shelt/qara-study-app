import {
  adjacentMonth,
  calendarMonth,
  canShowMonth,
  formatMeetingDate,
  meetingFormValue,
  meetingChoiceLabel,
  meetingTimeChoices,
} from "../../../src/features/sessions/model/meeting-choices";

const TODAY = new Date(2026, 10, 16);

describe("meetingFormValue", () => {
  it("splits a local meeting instant into the draft fields", () => {
    const iso = new Date(2026, 10, 16, 19, 30).toISOString();
    expect(meetingFormValue(iso)).toEqual({
      date: "2026-11-16",
      time: "19:30",
    });
    expect(meetingFormValue(null)).toEqual({ date: "", time: "" });
    expect(meetingFormValue("not-a-time")).toEqual({ date: "", time: "" });
  });
});

describe("calendarMonth", () => {
  it("lays out November 2026 from Sunday and keeps earlier days visible", () => {
    const month = calendarMonth(2026, 11, TODAY);
    const days = month.weeks.flat().filter((day) => day !== null);

    expect(month.label).toBe("November 2026");
    expect(month.weeks[0]?.[0]?.date).toBe("2026-11-01");
    expect(days.find((day) => day.date === "2026-11-15")?.selectable).toBe(
      false,
    );
    expect(days.find((day) => day.date === "2026-11-16")).toMatchObject({
      selectable: true,
      isToday: true,
    });
    expect(days).toHaveLength(30);
  });

  it("pads December 2026 so the first day lands on Tuesday", () => {
    const month = calendarMonth(2026, 12, TODAY);

    expect(month.weeks[0]?.slice(0, 3).map((day) => day?.day ?? null)).toEqual([
      null,
      null,
      1,
    ]);
  });
});

describe("canShowMonth", () => {
  it("allows this month through one year ahead", () => {
    expect(canShowMonth(2026, 10, TODAY)).toBe(false);
    expect(canShowMonth(2026, 11, TODAY)).toBe(true);
    expect(canShowMonth(2027, 11, TODAY)).toBe(true);
    expect(canShowMonth(2027, 12, TODAY)).toBe(false);
    expect(adjacentMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
  });
});

describe("formatMeetingDate", () => {
  it("reads a saved date and leaves a blank date unnamed", () => {
    expect(formatMeetingDate("2026-11-16")).toBe("Monday, November 16, 2026");
    expect(formatMeetingDate("")).toBe("No date");
  });
});

describe("meetingTimeChoices", () => {
  it("offers no time and every half hour on a 12-hour clock", () => {
    const choices = meetingTimeChoices();

    expect(choices[0]).toEqual({ value: "", label: "No time" });
    expect(choices.find((choice) => choice.value === "00:00")?.label).toBe(
      "12:00 AM",
    );
    expect(choices.find((choice) => choice.value === "12:00")?.label).toBe(
      "12:00 PM",
    );
    expect(choices.find((choice) => choice.value === "19:30")?.label).toBe(
      "7:30 PM",
    );
    expect(choices).toHaveLength(49);
  });
});

describe("meetingChoiceLabel", () => {
  it("uses the menu label, and keeps a value the menu does not list", () => {
    const choices = meetingTimeChoices();

    expect(meetingChoiceLabel(choices, "19:30", "No time")).toBe("7:30 PM");
    expect(meetingChoiceLabel(choices, "", "No time")).toBe("No time");
    expect(meetingChoiceLabel(choices, "19:15", "No time")).toBe("19:15");
  });
});
