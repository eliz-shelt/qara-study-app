import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

import { shouldClearQueryCache } from "../../lib/query-client";

/**
 * Clears the query cache when the signed-in user signs out or changes, so one
 * user's cached data never shows to the next user on the same device.
 */
export function useClearQueryCacheOnUserChange(userId: string | null): void {
  const queryClient = useQueryClient();
  const previousUserId = useRef<string | null>(null);

  useEffect(() => {
    if (shouldClearQueryCache(previousUserId.current, userId)) {
      queryClient.clear();
    }
    previousUserId.current = userId;
  }, [queryClient, userId]);
}
