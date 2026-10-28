import { useLocalSearchParams } from "expo-router";

import { ComingSoonScreen } from "../../../../../../src/components/coming-soon-screen";
import { readRequiredParam } from "../../../../../../src/lib/route-params";

/**
 * Leader facilitation stub at `/studies/[studyId]/sessions/[sessionId]/facilitate`.
 */
export default function FacilitateScreen() {
  const params = useLocalSearchParams<{
    studyId: string;
    sessionId: string;
  }>();
  const studyId = readRequiredParam(params.studyId);
  const sessionId = readRequiredParam(params.sessionId);

  if (!studyId.ok) {
    return (
      <ComingSoonScreen
        title="Facilitate"
        message="This page is missing a study."
      />
    );
  }

  if (!sessionId.ok) {
    return (
      <ComingSoonScreen
        title="Facilitate"
        message="This page is missing a session."
      />
    );
  }

  return (
    <ComingSoonScreen
      title="Facilitate"
      detail={`Study ${studyId.value} · Session ${sessionId.value}`}
    />
  );
}
