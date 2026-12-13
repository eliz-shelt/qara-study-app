import { saveHtmlAsPdf } from "../../lib/save-pdf";
import { participationReportHtml } from "./model/participation-report-html";
import { PARTICIPATION_MESSAGES } from "./model/participation-report";
import type { ParticipationReport } from "./model/participation-report";

/**
 * Opens the device's save or share sheet for a PDF of this report.
 * On web, the browser print dialog is how the leader saves a PDF.
 *
 * @param report - The counted report.
 * @returns Whether the sheet opened.
 */
export function downloadParticipationReportPdf(
  report: ParticipationReport,
): Promise<boolean> {
  return saveHtmlAsPdf(
    participationReportHtml(report),
    PARTICIPATION_MESSAGES.reportTitle,
  );
}
