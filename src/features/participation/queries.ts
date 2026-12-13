import { useMutation } from "@tanstack/react-query";

import { useAuthSession } from "../auth/use-auth-session";
import { readParticipationReportSource } from "./api";
import { ParticipationRequestError } from "./model/participation-error";
import {
  buildParticipationReport,
  PARTICIPATION_MESSAGES,
} from "./model/participation-report";
import { downloadParticipationReportPdf } from "./participation-report-pdf";

/**
 * Export action exposed to the screen.
 */
export type UseExportParticipationReport = {
  /** True while the report is loading or the sheet is opening. */
  readonly isExporting: boolean;
  /** Builds the report and opens the save sheet. Resolves to whether it opened. */
  readonly exportReport: () => Promise<boolean>;
};

/**
 * Exports one study's participation report. The report is read fresh each
 * time and is not cached or stored.
 *
 * @param studyId - Study the leader is exporting.
 * @returns The export action.
 */
export function useExportParticipationReport(
  studyId: string,
): UseExportParticipationReport {
  const auth = useAuthSession();
  const userId = auth.status === "loading" ? null : auth.userId;
  const mutation = useMutation({
    mutationFn: async () => {
      if (userId === null) {
        throw new ParticipationRequestError(
          PARTICIPATION_MESSAGES.couldNotLoad,
        );
      }
      const source = await readParticipationReportSource(
        studyId,
        userId,
        new Date(),
      );
      return downloadParticipationReportPdf(buildParticipationReport(source));
    },
  });

  return {
    isExporting: mutation.isPending,
    exportReport: () => mutation.mutateAsync(),
  };
}
