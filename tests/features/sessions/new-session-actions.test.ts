import { SESSION_READER_MESSAGES } from "../../../src/features/sessions/model/session-reader";
import { DRAFT_SESSION_MESSAGES } from "../../../src/features/sessions/model/draft-session";
import {
  isPublishAfterSaveFailure,
  newSessionButtonLabels,
  newSessionPublishPress,
  newSessionSavePress,
  savedDraftPublishMessage,
  type NewSessionFormState,
} from "../../../src/features/sessions/model/new-session-actions";

const idle: NewSessionFormState = {
  pending: null,
  sessionId: null,
  incomplete: false,
};

describe("new session actions", () => {
  it("offers save as draft and publish on an empty form", () => {
    expect(newSessionButtonLabels(null)).toEqual({
      save: "Save as draft",
      publish: "Publish session",
    });
    expect(newSessionSavePress(idle)).toBe("create");
    expect(newSessionPublishPress(idle)).toBe("create");
  });

  it("names only the action that is in flight", () => {
    expect(newSessionButtonLabels("draft")).toEqual({
      save: "Saving draft…",
      publish: "Publish session",
    });
    expect(newSessionButtonLabels("publish")).toEqual({
      save: "Save as draft",
      publish: "Publishing…",
    });
    expect(newSessionSavePress({ ...idle, pending: "publish" })).toBe(
      "blocked",
    );
    expect(newSessionPublishPress({ ...idle, pending: "draft" })).toBe(
      "blocked",
    );
  });

  it("blocks both buttons when the draft row is incomplete", () => {
    const incomplete: NewSessionFormState = {
      pending: null,
      sessionId: "session-1",
      incomplete: true,
    };
    expect(newSessionSavePress(incomplete)).toBe("blocked");
    expect(newSessionPublishPress(incomplete)).toBe("blocked");
  });

  it("leaves a finished draft, and publishes it without saving again", () => {
    const saved: NewSessionFormState = {
      pending: null,
      sessionId: "session-1",
      incomplete: false,
    };
    expect(newSessionSavePress(saved)).toBe("leave");
    expect(newSessionPublishPress(saved)).toBe("publish-saved");
  });

  it("recognizes a saved draft that still needs publishing", () => {
    expect(
      isPublishAfterSaveFailure({
        ok: false,
        publishFailed: true,
        sessionId: "session-1",
        message: SESSION_READER_MESSAGES.couldNotPublish,
      }),
    ).toBe(true);
    expect(
      isPublishAfterSaveFailure({
        ok: false,
        fieldErrors: { title: DRAFT_SESSION_MESSAGES.titleRequired },
        passageErrors: [],
        resourceErrors: [],
      }),
    ).toBe(false);
    expect(
      isPublishAfterSaveFailure({ ok: true, sessionId: "session-1" }),
    ).toBe(false);
  });

  it("says the draft was saved when publishing did not finish", () => {
    expect(
      savedDraftPublishMessage(SESSION_READER_MESSAGES.couldNotPublish),
    ).toBe(`The draft was saved. ${SESSION_READER_MESSAGES.couldNotPublish}`);
  });
});
