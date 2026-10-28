import { Link, useLocalSearchParams } from "expo-router";
import { Text, View } from "react-native";

import { ComingSoonScreen } from "../../src/components/coming-soon-screen";
import { joinReturnPath } from "../../src/features/auth/model/session-gate";
import { inviteCodeSchema } from "../../src/lib/invite-code";
import { readRequiredParam } from "../../src/lib/route-params";

/**
 * Invite claim stub at `/join/[code]`. Reachable signed in or out. Its sign-in
 * and sign-up links carry `returnTo` so the invite survives authentication.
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

  const parsedCode = inviteCodeSchema.safeParse(code.value);
  if (!parsedCode.success) {
    return (
      <ComingSoonScreen title="Join" message="This invite code is not valid." />
    );
  }

  const returnTo = joinReturnPath(parsedCode.data);

  return (
    <View className="flex-1 items-center justify-center bg-background px-lg">
      <ComingSoonScreen title="Join" detail={`Code ${parsedCode.data}`} />
      <Link href={{ pathname: "/", params: { returnTo } }}>
        <Text className="text-body text-accent">Sign in</Text>
      </Link>
      <Link href={{ pathname: "/sign-up", params: { returnTo } }}>
        <Text className="text-body text-accent mt-sm">Create an account</Text>
      </Link>
    </View>
  );
}
