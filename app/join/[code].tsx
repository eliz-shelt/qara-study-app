import { useLocalSearchParams } from "expo-router";

import { ComingSoonScreen } from "../../src/components/coming-soon-screen";
import { readRequiredParam } from "../../src/lib/route-params";

/**
 * Invite claim stub at `/join/[code]`.
 */
export default function JoinScreen() {
  const params = useLocalSearchParams<{ code: string }>();
  const code = readRequiredParam(params.code);

  if (!code.ok) {
    return (
      <ComingSoonScreen
        title="Join"
        message="This invite link is missing a code."
      />
    );
  }

  return <ComingSoonScreen title="Join" detail={`Code ${code.value}`} />;
}
