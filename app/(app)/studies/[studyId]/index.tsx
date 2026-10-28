import { useLocalSearchParams } from "expo-router";

import { ComingSoonScreen } from "../../../../src/components/coming-soon-screen";
import { readUuidParam } from "../../../../src/lib/route-params";

/**
 * Study home stub at `/studies/[studyId]`.
 */
export default function StudyScreen() {
  const params = useLocalSearchParams<{ studyId: string }>();
  const studyId = readUuidParam(params.studyId);

  if (!studyId.ok) {
    return (
      <ComingSoonScreen
        title="Study"
        message="This page needs a valid study."
      />
    );
  }

  return <ComingSoonScreen title="Study" detail={`Study ${studyId.value}`} />;
}
