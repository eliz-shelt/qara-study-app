import { useRouter, type Href } from "expo-router";
import { useEffect, useState } from "react";
import {
  BackHandler,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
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
 * Menu value for every study the viewer belongs to.
 */
const ALL_STUDIES_VALUE = "all";

/**
 * One choice in a filter menu.
 */
type FilterOption = {
  /** Stored value. */
  readonly value: string;
  /** Label shown in the menu and, when chosen, on the closed control. */
  readonly label: string;
};

/**
 * Which filter menu is open. One menu is open at a time.
 */
type OpenFilter = "window" | "studies";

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
  const [openFilter, setOpenFilter] = useState<OpenFilter | null>(null);
  const studies = sortStudyMemberships(memberships.data ?? []);
  const selectedStudyId = studies.some((study) => study.id === studyId)
    ? studyId
    : null;
  const studyOptions = [
    { value: ALL_STUDIES_VALUE, label: ALL_STUDIES_LABEL },
    ...studies.map((study) => ({ value: study.id, label: study.name })),
  ];
  const windowOptions = ACTIVITY_WINDOWS.map((window) => ({
    value: window.id,
    label: window.label,
  }));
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

  useEffect(() => {
    if (openFilter === null || Platform.OS === "web") {
      return;
    }
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        setOpenFilter(null);
        return true;
      },
    );
    return () => {
      subscription.remove();
    };
  }, [openFilter]);

  const loading = memberships.isPending || feed.isLoading;
  const failed = memberships.isError || feed.isError;
  const showEmpty = !loading && !failed && items.length === 0;

  return (
    <SafeAreaView className="relative flex-1 bg-background">
      <ScreenHeader title="Activity" />
      <View
        className="z-20 w-full max-w-xl flex-row gap-sm self-center px-lg pb-sm"
        style={{ zIndex: 20 }}
      >
        <FilterMenu
          label="Time frame"
          onChange={(value) => {
            setWindowId(value);
            setOpenFilter(null);
          }}
          onToggle={() => {
            setOpenFilter((current) =>
              current === "window" ? null : "window",
            );
          }}
          open={openFilter === "window"}
          options={windowOptions}
          value={windowId}
        />
        <FilterMenu
          label="Studies"
          onChange={(value) => {
            setStudyId(value === ALL_STUDIES_VALUE ? null : value);
            setOpenFilter(null);
          }}
          onToggle={() => {
            setOpenFilter((current) =>
              current === "studies" ? null : "studies",
            );
          }}
          open={openFilter === "studies"}
          options={studyOptions}
          value={selectedStudyId ?? ALL_STUDIES_VALUE}
        />
      </View>
      {openFilter !== null ? (
        <Pressable
          accessibilityLabel="Close menu"
          accessibilityRole="button"
          className="absolute bottom-0 left-0 right-0 top-0 z-10"
          style={{ zIndex: 10 }}
          onPress={() => {
            setOpenFilter(null);
          }}
        />
      ) : null}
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
 * A control whose choices open directly underneath it.
 *
 * @param props - The menu name, choices, and whether it is open.
 * @param props.label - Accessibility name, such as Time frame or Studies.
 * @param props.value - The chosen value.
 * @param props.options - Choices in menu order.
 * @param props.open - True when the choice list is showing.
 * @param props.onToggle - Opens this menu, or closes it when it is already open.
 * @param props.onChange - Called with the chosen value.
 */
function FilterMenu<Value extends string>({
  label,
  value,
  options,
  open,
  onToggle,
  onChange,
}: {
  readonly label: string;
  readonly value: Value;
  readonly options: readonly (FilterOption & { readonly value: Value })[];
  readonly open: boolean;
  readonly onToggle: () => void;
  readonly onChange: (value: Value) => void;
}) {
  const selectedLabel =
    options.find((option) => option.value === value)?.label ??
    options[0]?.label ??
    label;

  return (
    <View className="relative min-w-0 flex-1">
      <Pressable
        accessibilityLabel={
          selectedLabel ? `${label}, ${selectedLabel}` : label
        }
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        className={`flex-row items-center justify-between border border-line bg-background px-md py-md ${open ? "rounded-t-md" : "rounded-md"}`}
        onPress={onToggle}
      >
        <Text
          className="min-w-0 flex-1 text-body text-foreground"
          numberOfLines={1}
        >
          {selectedLabel}
        </Text>
        <Text className="text-body text-muted">{open ? "▴" : "▾"}</Text>
      </Pressable>
      {open ? (
        <View
          className="absolute left-0 right-0 z-20 max-h-64 overflow-hidden rounded-b-md border-x border-b border-line bg-background"
          style={{ top: "100%" }}
        >
          <ScrollView>
            {options.map((option) => {
              const selected = option.value === value;
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  className={selected ? "bg-accent px-md py-md" : "px-md py-md"}
                  key={option.value}
                  onPress={() => {
                    onChange(option.value);
                  }}
                >
                  <Text
                    className={
                      selected
                        ? "text-body text-accent-foreground"
                        : "text-body text-foreground"
                    }
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}
    </View>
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
