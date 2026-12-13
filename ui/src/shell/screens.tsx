import { isSameSurface, surfaceKey, type Destination, type Surface } from "@basalt/sdk";
import {
  Component,
  createContext,
  lazy,
  memo,
  Suspense,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { EmptyState } from "@/components/arc/empty-state/empty-state";
import { Spinner } from "@/components/spinner";
import { useRoute, useSnapshotValue } from "@/host/context";
import { EmptyAction } from "@/screens/empty";
import { HomeScreen } from "@/screens/home";
import { classes } from "@/styles/classes";
import { iconSize, stroke } from "@/styles/icons";
import { dialogLoaders } from "./dialogs";
import { DepthContext } from "./screen";
import { TitleBarActive } from "./titlebar";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

const loadBookmarks = () => import("@/screens/bookmarks");
const loadHistory = () => import("@/screens/history");
const loadDigest = () => import("@/digest/screen");
const loadList = () => import("@/screens/list");
const loadLists = () => import("@/screens/lists");
const loadNotifications = () => import("@/screens/notifications");
const loadPost = () => import("@/screens/post");
const loadProfile = () => import("@/screens/profile");
const loadSearch = () => import("@/screens/search");
function createScreens() {
  return {
    BookmarksScreen: lazy(() =>
      loadBookmarks().then((screen) => ({ default: screen.BookmarksScreen })),
    ),
    HistoryScreen: lazy(() => loadHistory().then((screen) => ({ default: screen.HistoryScreen }))),
    DigestScreen: lazy(() => loadDigest().then((screen) => ({ default: screen.DigestScreen }))),
    ListScreen: lazy(() => loadList().then((screen) => ({ default: screen.ListScreen }))),
    ListsScreen: lazy(() => loadLists().then((screen) => ({ default: screen.ListsScreen }))),
    NotificationsScreen: lazy(() =>
      loadNotifications().then((screen) => ({ default: screen.NotificationsScreen })),
    ),
    PostScreen: lazy(() => loadPost().then((screen) => ({ default: screen.PostScreen }))),
    ProfileScreen: lazy(() => loadProfile().then((screen) => ({ default: screen.ProfileScreen }))),
    SearchScreen: lazy(() => loadSearch().then((screen) => ({ default: screen.SearchScreen }))),
  };
}

type ScreenModules = ReturnType<typeof createScreens>;

const ScreensContext = createContext<{ screens: ScreenModules; retry: () => void }>({
  screens: createScreens(),
  retry: () => {},
});

export function ScreensProvider({ children }: { children: ReactNode }) {
  const [screens, setScreens] = useState(createScreens);
  const value = useMemo(() => ({ screens, retry: () => setScreens(createScreens()) }), [screens]);
  return <ScreensContext value={value}>{children}</ScreensContext>;
}

export function prefetchChunks(
  loaders: readonly (() => Promise<unknown>)[],
  idle: (callback: () => void) => () => void,
) {
  let isCancelled = false;
  let cancelIdle: (() => void) | undefined;
  let position = 0;
  function schedule() {
    if (isCancelled || position >= loaders.length) return;
    cancelIdle = idle(() => {
      const load = loaders[position++];
      if (load)
        void load()
          .catch(() => {})
          .then(schedule);
    });
  }
  schedule();
  return () => {
    isCancelled = true;
    cancelIdle?.();
  };
}

class ScreenBoundary extends Component<
  { children: ReactNode; onRetry: () => void },
  { hasFailed: boolean }
> {
  override state = { hasFailed: false };
  static getDerivedStateFromError() {
    return { hasFailed: true };
  }
  override render() {
    if (!this.state.hasFailed) return this.props.children;
    return (
      <div role="alert" className="pt-space-16">
        <EmptyState
          icon={
            <Icon
              glyph={glyph.warning}
              size={iconSize.rail}
              strokeWidth={stroke.regular}
              aria-hidden="true"
            />
          }
          title="This screen could not load"
          description="Something went wrong while opening it."
          action={
            <EmptyAction
              title="Retry"
              onPress={() => {
                this.props.onRetry();
                this.setState({ hasFailed: false });
              }}
            />
          }
        />
      </div>
    );
  }
}

type Home = Extract<Surface, { kind: "home" }>;

const homeTabs: readonly Home[] = [
  { kind: "home", tab: "forYou" },
  { kind: "home", tab: "following" },
];

function SurfaceScreen({
  surface,
  destination,
}: {
  surface: Surface | null;
  destination: Destination;
}) {
  const {
    SearchScreen,
    ProfileScreen,
    PostScreen,
    NotificationsScreen,
    BookmarksScreen,
    ListsScreen,
    ListScreen,
    HistoryScreen,
    DigestScreen,
  } = useContext(ScreensContext).screens;
  if (surface === null) {
    if (destination === "digest") return <DigestScreen />;
    return destination === "search" ? (
      <SearchScreen surface={null} />
    ) : (
      <ProfileScreen surface={null} />
    );
  }
  switch (surface.kind) {
    case "home":
      return <HomeScreen surface={surface} />;
    case "profile":
      return <ProfileScreen surface={surface} />;
    case "post":
      return <PostScreen surface={surface} />;
    case "search":
      return <SearchScreen surface={surface} />;
    case "notifications":
      return <NotificationsScreen surface={surface} />;
    case "bookmarks":
      return <BookmarksScreen surface={surface} />;
    case "lists":
      return <ListsScreen surface={surface} />;
    case "list":
      return <ListScreen surface={surface} />;
    case "history":
      return <HistoryScreen surface={surface} />;
  }
}

export function SurfaceView({
  surface,
  destination,
  depth,
}: {
  surface: Surface | null;
  destination: Destination;
  depth: number;
}) {
  const { retry } = useContext(ScreensContext);
  return (
    <DepthContext value={depth}>
      <ScreenBoundary
        key={surface === null ? destination : `${depth}${surfaceKey(surface)}`}
        onRetry={retry}
      >
        <Suspense
          fallback={
            <div className="flex justify-center pt-space-16">
              <Spinner className="animate-appear" label="Loading screen" />
            </div>
          }
        >
          <SurfaceScreen surface={surface} destination={destination} />
        </Suspense>
      </ScreenBoundary>
    </DepthContext>
  );
}

export const Screens = memo(function Screens({
  surface,
  depth,
}: {
  surface: Surface | null;
  depth: number;
}) {
  const route = useRoute();
  const isHomeShown = surface?.kind === "home";
  const isHomeReady = useSnapshotValue(
    (snapshot) =>
      surface?.kind === "home" &&
      isSameSurface(surface, snapshot.surface) &&
      (snapshot.feed.status === "ready" || snapshot.feed.status === "cached"),
  );
  const [hasRenderedHome, setHasRenderedHome] = useState(false);
  useEffect(() => {
    if (!isHomeReady || hasRenderedHome) return;
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => {
        setHasRenderedHome(true);
      });
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, [isHomeReady, hasRenderedHome]);
  useEffect(() => {
    if (!hasRenderedHome) return;
    return prefetchChunks(
      [
        loadBookmarks,
        loadHistory,
        loadDigest,
        loadList,
        loadLists,
        loadNotifications,
        loadPost,
        loadProfile,
        loadSearch,
        ...dialogLoaders,
      ],
      (callback) => {
        if (window.requestIdleCallback) {
          const handle = window.requestIdleCallback(callback, { timeout: 1500 });
          return () => window.cancelIdleCallback(handle);
        }
        const handle = window.setTimeout(callback, 1500);
        return () => window.clearTimeout(handle);
      },
    );
  }, [hasRenderedHome]);
  return (
    <>
      {homeTabs.map((tab) => {
        const isShown = isHomeShown && isSameSurface(surface, tab);
        return (
          <div
            key={surfaceKey(tab)}
            className={classes("absolute inset-0", !isShown && "[content-visibility:hidden]")}
            inert={!isShown}
          >
            <TitleBarActive isActive={isShown}>
              <HomeScreen surface={tab} />
            </TitleBarActive>
          </div>
        );
      })}
      {!isHomeShown && (
        <SurfaceView surface={surface} destination={route.destination} depth={depth} />
      )}
    </>
  );
});
