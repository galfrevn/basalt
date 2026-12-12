import {
  isSameSurface,
  shownSurface,
  surfaceKey,
  type Destination,
  type Surface,
} from "@basalt/sdk";
import { lazy, memo, Suspense, useEffect } from "react";
import { Spinner } from "@/components/spinner";
import { useRoute } from "@/host/context";
import { HomeScreen } from "@/screens/home";
import { classes } from "@/styles/classes";

const loadBookmarks = () => import("@/screens/bookmarks");
const loadList = () => import("@/screens/list");
const loadLists = () => import("@/screens/lists");
const loadNotifications = () => import("@/screens/notifications");
const loadPost = () => import("@/screens/post");
const loadProfile = () => import("@/screens/profile");
const loadSearch = () => import("@/screens/search");
const BookmarksScreen = lazy(() =>
  loadBookmarks().then((screen) => ({ default: screen.BookmarksScreen })),
);
const ListScreen = lazy(() => loadList().then((screen) => ({ default: screen.ListScreen })));
const ListsScreen = lazy(() => loadLists().then((screen) => ({ default: screen.ListsScreen })));
const NotificationsScreen = lazy(() =>
  loadNotifications().then((screen) => ({ default: screen.NotificationsScreen })),
);
const PostScreen = lazy(() => loadPost().then((screen) => ({ default: screen.PostScreen })));
const ProfileScreen = lazy(() =>
  loadProfile().then((screen) => ({ default: screen.ProfileScreen })),
);
const SearchScreen = lazy(() => loadSearch().then((screen) => ({ default: screen.SearchScreen })));

function prefetch() {
  void Promise.allSettled([
    loadBookmarks(),
    loadList(),
    loadLists(),
    loadNotifications(),
    loadPost(),
    loadProfile(),
    loadSearch(),
  ]);
}

type Home = Extract<Surface, { kind: "home" }>;

const homeTabs: readonly Home[] = [
  { kind: "home", tab: "forYou" },
  { kind: "home", tab: "following" },
];

function Unhomed({ surface, destination }: { surface: Surface | null; destination: Destination }) {
  if (surface === null)
    return destination === "search" ? (
      <SearchScreen surface={null} />
    ) : (
      <ProfileScreen surface={null} />
    );
  switch (surface.kind) {
    case "home":
      return null;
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
  }
}

export const Screens = memo(function Screens() {
  useEffect(() => {
    let second = 0;
    let idle = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => {
        idle = window.requestIdleCallback
          ? window.requestIdleCallback(prefetch)
          : window.setTimeout(prefetch, 0);
      });
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
      else clearTimeout(idle);
    };
  }, []);
  const route = useRoute();
  const surface = shownSurface(route);
  const isHomeShown = surface?.kind === "home";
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
            <HomeScreen surface={tab} />
          </div>
        );
      })}
      {!isHomeShown && (
        <Suspense fallback={<Spinner label="Loading screen" />}>
          <Unhomed
            surface={surface}
            destination={route.destination}
            key={
              surface === null ? route.destination : `${route.stack.length}${surfaceKey(surface)}`
            }
          />
        </Suspense>
      )}
    </>
  );
});
