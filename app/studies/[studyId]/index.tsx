import { useLocalSearchParams } from "expo-router";

import { ComingSoonScreen } from "../../../src/components/coming-soon-screen";
import { readRequiredParam } from "../../../src/lib/route-params";

/**
 * Study home stub at `/studies/[studyId]`.
 */
export default function StudyScreen() {
  const params = useLocalSearchParams<{ studyId: string }>();
  const studyId = readRequiredParam(params.studyId);

  if (!studyId.ok) {
    return (
      <ComingSoonScreen
        title="Study"
        message="This page is missing a study."
      />
    );
  }

  return <ComingSoonScreen title="Study" detail={`Study ${studyId.value}`} />;
}
