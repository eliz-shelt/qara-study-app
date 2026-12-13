import { saveHtmlAsPdf } from "../../lib/save-pdf";
import { discussionPlanDocumentHtml } from "./model/discussion-markdown";
import { DISCUSSION_PLAN_MESSAGES } from "./model/discussion-plan";

/**
 * Opens the device's save or share sheet for a PDF of this draft.
 * On web, the browser print dialog is how the leader saves a PDF.
 *
 * @param markdown - Draft text from the model.
 * @returns Whether the sheet opened.
 */
export function downloadDiscussionPlanPdf(markdown: string): Promise<boolean> {
  return saveHtmlAsPdf(
    discussionPlanDocumentHtml(markdown),
    DISCUSSION_PLAN_MESSAGES.draftLabel,
  );
}
