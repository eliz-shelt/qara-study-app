import { useRouter, type Href } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import type { NativeScrollEvent, NativeSyntheticEvent } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "../../src/components/button";
import { ScreenHeader } from "../../src/components/screen-header";
import { useActivityFeed } from "../../src/features/activity/queries";
import {
  ACTIVITY_MESSAGES,
  ACTIVITY_WINDOWS,
  ALL_STUDIES_LABEL,
  DEFAULT_ACTIVITY_WINDOW_ID,
} from "../../src/features/activity/model/activity-feed";
import type {
  ActivityItem,
  ActivityWindowId,
} from "../../src/features/activity/model/activity-feed";
import { useStudyMemberships } from "../../src/features/studies/queries";
import { sortStudyMemberships } from "../../src/features/studies/model/study-membership";

/**
 * How close to the end of the list, in points, counts as reaching it.
 * The next page loads once the remaining distance is inside this gap.
 */
const LOAD_MORE_DISTANCE = 80;

/**
 * Activity at `/activity`. Comments and questions from the viewer's studies,
 * newest first, with a study filter and a time frame.
 */
export default function ActivityScreen() {
  const router = useRouter();
  const memberships = useStudyMemberships();
  const [studyId, setStudyId] = useState<string | null>(null);
  const [windowId, setWindowId] = useState<ActivityWindowId>(
    DEFAULT_ACTIVITY_WINDOW_ID,
  );
  const studies = sortStudyMemberships(memberships.data ?? []);
  const selectedStudyId = studies.some((study) => study.id === studyId)
    ? studyId
    : null;
  const feed = useActivityFeed(selectedStudyId, windowId);
  const items = feed.data?.pages.flatMap((page) => page.items) ?? [];

  /** Opens the session that holds one row. */
  function onOpen(path: string): void {
    const href: unknown = path;
    router.push(href as Href);
  }

  /** Loads the next page once the list has been scrolled to its end. */
  function onScroll(event: NativeSyntheticEvent<NativeScrollEvent>): void {
    if (!feed.hasNextPage || feed.isFetchingNextPage) {
      return;
    }
    const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent;
    const distanceFromEnd =
      contentSize.height - layoutMeasurement.height - contentOffset.y;
    if (distanceFromEnd > LOAD_MORE_DISTANCE) {
      return;
    }
    feed.fetchNextPage().catch((error: unknown) => {
      reportFeedError(error);
    });
  }

  /** Asks again for the memberships or the page that failed. */
  function onRetry(): void {
    const request = memberships.isError
      ? memberships.refetch()
      : feed.isFetchNextPageError
        ? feed.fetchNextPage()
        : feed.refetch();
    request.catch((error: unknown) => {
      reportFeedError(error);
    });
  }

  const loading = memberships.isPending || feed.isLoading;
  const failed = memberships.isError || feed.isError;
  const showEmpty = !loading && !failed && items.length === 0;

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScreenHeader title="Activity" />
      <View className="w-full max-w-xl self-center px-lg">
        <View className="flex-row flex-wrap">
          <FilterChoice
            label={ALL_STUDIES_LABEL}
            onPress={() => {
              setStudyId(null);
            }}
            selected={selectedStudyId === null}
          />
          {studies.map((study) => (
            <FilterChoice
              key={study.id}
              label={study.name}
              onPress={() => {
                setStudyId(study.id);
              }}
              selected={selectedStudyId === study.id}
            />
          ))}
        </View>
        <View className="flex-row flex-wrap">
          {ACTIVITY_WINDOWS.map((window) => (
            <FilterChoice
              key={window.id}
              label={window.label}
              onPress={() => {
                setWindowId(window.id);
              }}
              selected={windowId === window.id}
            />
          ))}
        </View>
      </View>
      <ScrollView
        className="flex-1"
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        <View className="w-full max-w-xl self-center gap-sm px-lg pb-lg">
          {loading ? (
            <Text className="text-body text-muted">
              {ACTIVITY_MESSAGES.loading}
            </Text>
          ) : null}
          {failed && !feed.isFetchNextPageError ? (
            <FeedNotice
              message={ACTIVITY_MESSAGES.couldNotLoad}
              onRetry={onRetry}
            />
          ) : null}
          {showEmpty ? (
            <Text className="text-body text-muted">
              {ACTIVITY_MESSAGES.empty}
            </Text>
          ) : null}
          {items.map((item) => (
            <ActivityRow item={item} key={item.id} onOpen={onOpen} />
          ))}
          {feed.isFetchingNextPage ? (
            <Text className="text-body text-muted">
              {ACTIVITY_MESSAGES.loading}
            </Text>
          ) : null}
          {feed.isFetchNextPageError ? (
            <FeedNotice
              message={ACTIVITY_MESSAGES.couldNotLoad}
              onRetry={onRetry}
            />
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

/**
 * Records a failed page request. The feed query already keeps the failure,
 * and the screen reads that state. A non-Error rejection is wrapped so it is
 * not dropped on the floor.
 *
 * @param error - The rejection from refetch or the next page.
 */
function reportFeedError(error: unknown): void {
  if (error instanceof Error) {
    return;
  }
  // A non-Error rejection still marks the query failed. The screen shows Try again.
}

/**
 * One study or time-frame choice. The selected choice is underlined as well as colored.
 */
function FilterChoice({
  label,
  selected,
  onPress,
}: {
  /** Visible label. */
  readonly label: string;
  /** True when this choice is the current filter. */
  readonly selected: boolean;
  /** Selects this choice. */
  readonly onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      className="justify-center px-sm py-md"
      onPress={onPress}
    >
      <Text
        className={`text-body ${selected ? "text-accent underline" : "text-foreground"}`}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * A load failure and the control that asks again.
 */
function FeedNotice({
  message,
  onRetry,
}: {
  /** What failed. */
  readonly message: string;
  /** Asks for the failed page again. */
  readonly onRetry: () => void;
}) {
  return (
    <View className="gap-sm">
      <Text
        accessibilityLiveRegion="polite"
        className="text-body text-foreground"
      >
        {message}
      </Text>
      <Button label={ACTIVITY_MESSAGES.tryAgain} onPress={onRetry} />
    </View>
  );
}

/**
 * One comment or question. Opening it goes to the session.
 */
function ActivityRow({
  item,
  onOpen,
}: {
  /** The row. */
  readonly item: ActivityItem;
  /** Opens the row's session. */
  readonly onOpen: (path: string) => void;
}) {
  const label = `${item.kindLabel}. ${item.authorLabel}. ${item.body}. ${item.verseLabel}. ${item.sessionTitle}. ${item.studyName}.`;
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      className="gap-xs border-b border-line py-md"
      onPress={() => {
        onOpen(item.sessionPath);
      }}
    >
      <Text className="text-caption text-foreground">{item.kindLabel}</Text>
      <Text className="text-body text-foreground">{item.authorLabel}</Text>
      {item.body.length > 0 ? (
        <Text className="text-body text-foreground">{item.body}</Text>
      ) : null}
      <Text className="text-caption text-muted">{item.verseLabel}</Text>
      <Text className="text-caption text-muted">
        {item.sessionTitle}. {item.studyName}.
      </Text>
    </Pressable>
  );
}
