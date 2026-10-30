import { Link, useLocalSearchParams, type Href } from "expo-router";
import { Text, View } from "react-native";

import { ComingSoonScreen } from "../../src/components/coming-soon-screen";
import {
  joinReturnPath,
  joinScreenActions,
  SIGNED_IN_HOME,
} from "../../src/features/auth/model/session-gate";
import type { JoinScreenAction } from "../../src/features/auth/model/session-gate";
import { useHasSession } from "../../src/features/auth/use-has-session";
import { inviteCodeSchema } from "../../src/lib/invite-code";
import { readRequiredParam } from "../../src/lib/route-params";

const JOIN_ACTION_LABEL: Record<JoinScreenAction, string> = {
  "sign-in": "Sign in",
  "sign-up": "Create an account",
  studies: "Studies",
};

/**
 * Invite claim stub at `/join/[code]`. Reachable signed in or out.
 * Signed-out links carry `returnTo` so the invite survives authentication.
 * A signed-in person goes to Studies; the entry links would only return here.
 */
export default function JoinScreen() {
  const params = useLocalSearchParams<{ code?: string | string[] }>();
  const hasSession = useHasSession();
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
  const actions = hasSession === null ? [] : joinScreenActions(hasSession);

  return (
    <View className="flex-1 items-center justify-center bg-background px-lg">
      <ComingSoonScreen title="Join" detail={`Code ${parsedCode.data}`} />
      <View className="items-center gap-sm">
        {actions.map((action) => (
          <Link href={joinActionHref(action, returnTo)} key={action}>
            <Text className="text-body text-accent">
              {JOIN_ACTION_LABEL[action]}
            </Text>
          </Link>
        ))}
      </View>
    </View>
  );
}

/**
 * Destination for one invite-stub action.
 */
function joinActionHref(action: JoinScreenAction, returnTo: string): Href {
  switch (action) {
    case "sign-in":
      return { pathname: "/", params: { returnTo } };
    case "sign-up":
      return { pathname: "/sign-up", params: { returnTo } };
    case "studies":
      return SIGNED_IN_HOME;
  }
}
