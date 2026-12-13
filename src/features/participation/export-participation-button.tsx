import { useState } from "react";
import { Text, View } from "react-native";

import { Button } from "../../components/button";
import { ParticipationRequestError } from "./model/participation-error";
import { PARTICIPATION_MESSAGES } from "./model/participation-report";
import { useExportParticipationReport } from "./queries";

/**
 * Props for {@link ExportParticipationButton}.
 */
export type ExportParticipationButtonProps = {
  /** Study to report on. */
  readonly studyId: string;
};

/**
 * Leader control that opens the save sheet for a participation PDF.
 */
export function ExportParticipationButton({
  studyId,
}: ExportParticipationButtonProps) {
  const { isExporting, exportReport } = useExportParticipationReport(studyId);
  const [message, setMessage] = useState<string | null>(null);

  /** Starts one export and reports a failure on screen. */
  function onExport(): void {
    if (isExporting) {
      return;
    }
    setMessage(null);
    exportReport()
      .then((opened) => {
        setMessage(opened ? null : PARTICIPATION_MESSAGES.couldNotOpen);
      })
      .catch((error: unknown) => {
        setMessage(
          error instanceof ParticipationRequestError
            ? error.message
            : PARTICIPATION_MESSAGES.couldNotLoad,
        );
      });
  }

  return (
    <View className="items-center gap-sm">
      <Button
        disabled={isExporting}
        label={
          isExporting
            ? PARTICIPATION_MESSAGES.preparing
            : PARTICIPATION_MESSAGES.exportLabel
        }
        onPress={onExport}
      />
      {message ? (
        <Text
          accessibilityLiveRegion="polite"
          className="text-center text-body text-foreground"
        >
          {message}
        </Text>
      ) : null}
    </View>
  );
}
