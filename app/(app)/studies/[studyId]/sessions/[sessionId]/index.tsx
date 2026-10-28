import { useLocalSearchParams } from "expo-router";

import { ComingSoonScreen } from "../../../../../../src/components/coming-soon-screen";
import { readRequiredParam } from "../../../../../../src/lib/route-params";

/**
 * Session reader stub at `/studies/[studyId]/sessions/[sessionId]`.
 */
export default function SessionScreen() {
  const params = useLocalSearchParams<{
    studyId: string;
    sessionId: string;
  }>();
  const studyId = readRequiredParam(params.studyId);
  const sessionId = readRequiredParam(params.sessionId);

  if (!studyId.ok) {
    return (
      <ComingSoonScreen
        title="Session"
        message="This page is missing a study."
      />
    );
  }

  if (!sessionId.ok) {
    return (
      <ComingSoonScreen
        title="Session"
        message="This page is missing a session."
      />
    );
  }

  return (
    <ComingSoonScreen
      title="Session"
      detail={`Study ${studyId.value} · Session ${sessionId.value}`}
    />
  );
}
