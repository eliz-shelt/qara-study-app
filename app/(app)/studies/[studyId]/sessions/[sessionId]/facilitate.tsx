import { useLocalSearchParams } from "expo-router";

import { ComingSoonScreen } from "../../../../../../src/components/coming-soon-screen";
import { readUuidParam } from "../../../../../../src/lib/route-params";

/**
 * Leader facilitation stub at `/studies/[studyId]/sessions/[sessionId]/facilitate`.
 */
export default function FacilitateScreen() {
  const params = useLocalSearchParams<{
    studyId: string;
    sessionId: string;
  }>();
  const studyId = readUuidParam(params.studyId);
  const sessionId = readUuidParam(params.sessionId);

  if (!studyId.ok) {
    return (
      <ComingSoonScreen
        title="Facilitate"
        message="This page needs a valid study."
      />
    );
  }

  if (!sessionId.ok) {
    return (
      <ComingSoonScreen
        title="Facilitate"
        message="This page needs a valid session."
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
