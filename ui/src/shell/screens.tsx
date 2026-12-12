import {
  isSameSurface,
  shownSurface,
  surfaceKey,
  type Destination,
  type Surface,
} from "@basalt/sdk";
import { memo } from "react";
import { useRoute } from "@/host/context";
import { BookmarksScreen } from "@/screens/bookmarks";
import { HomeScreen } from "@/screens/home";
import { ListScreen } from "@/screens/list";
import { ListsScreen } from "@/screens/lists";
import { NotificationsScreen } from "@/screens/notifications";
import { PostScreen } from "@/screens/post";
import { ProfileScreen } from "@/screens/profile";
import { SearchScreen } from "@/screens/search";
import { classes } from "@/styles/classes";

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
        <Unhomed
          surface={surface}
          destination={route.destination}
          key={surface === null ? route.destination : `${route.stack.length}${surfaceKey(surface)}`}
        />
      )}
    </>
  );
});
