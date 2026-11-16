import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";

import { discussionPlanDocumentHtml } from "./model/discussion-markdown";
import { DISCUSSION_PLAN_MESSAGES } from "./model/discussion-plan";

/**
 * A frame used to print one HTML document on web.
 */
type PrintFrame = {
  setAttribute(name: string, value: string): void;
  remove(): void;
  contentDocument: {
    open(): void;
    write(html: string): void;
    close(): void;
  } | null;
  contentWindow: {
    focus(): void;
    print(): void;
    addEventListener(type: "afterprint", listener: () => void): void;
  } | null;
};

/**
 * Opens the device's save or share sheet for a PDF of this draft.
 * On web, the browser print dialog is how the leader saves a PDF.
 *
 * @param markdown - Draft text from the model.
 * @returns Whether the sheet opened.
 */
export async function downloadDiscussionPlanPdf(
  markdown: string,
): Promise<boolean> {
  const html = discussionPlanDocumentHtml(markdown);
  try {
    if (Platform.OS === "web") {
      return printHtmlOnWeb(html);
    }
    const file = await Print.printToFileAsync({ html });
    if (!(await Sharing.isAvailableAsync())) {
      return false;
    }
    await Sharing.shareAsync(file.uri, {
      mimeType: "application/pdf",
      UTI: "com.adobe.pdf",
      dialogTitle: DISCUSSION_PLAN_MESSAGES.draftLabel,
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Prints an isolated document so the rest of the facilitate screen is not
 * included. The browser's print dialog can save that document as a PDF.
 *
 * @param html - The draft document.
 * @returns Whether the dialog opened.
 */
function printHtmlOnWeb(html: string): boolean {
  const documentHost = globalThis as {
    document?: {
      body?: { appendChild(frame: PrintFrame): void };
      createElement?(tag: string): PrintFrame;
    };
  };
  const host = documentHost.document;
  if (!host?.body || !host.createElement) {
    return false;
  }
  const frame = host.createElement("iframe");
  frame.setAttribute("style", "position:fixed;width:0;height:0;border:0");
  host.body.appendChild(frame);
  const printed = frame.contentDocument;
  const window = frame.contentWindow;
  if (!printed || !window) {
    frame.remove();
    return false;
  }
  printed.open();
  printed.write(html);
  printed.close();
  window.addEventListener("afterprint", () => {
    frame.remove();
  });
  window.focus();
  window.print();
  return true;
}
