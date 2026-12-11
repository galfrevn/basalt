import type { Destination, View } from "@basalt/sdk";
import {
  Bell,
  Bookmark,
  List,
  MessageSquareText,
  Search,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { memo } from "react";
import { EmptyState } from "@/components/arc/empty-state/empty-state";
import { useRoute } from "@/host/context";
import { classes } from "@/styles/classes";
import { iconSize, stroke } from "@/styles/icons";
import { Timeline } from "@/timeline/timeline";
import { Screen } from "./screen";

interface Upcoming {
  readonly title: string;
  readonly icon: LucideIcon;
  readonly heading: string;
  readonly description: string;
}

const destinations: Readonly<Record<Exclude<Destination, "home">, Upcoming>> = {
  search: {
    title: "Search",
    icon: Search,
    heading: "Search posts and people",
    description: "Results will show up here.",
  },
  notifications: {
    title: "Notifications",
    icon: Bell,
    heading: "No notifications to show",
    description: "Mentions, replies and new followers will show up here.",
  },
  bookmarks: {
    title: "Bookmarks",
    icon: Bookmark,
    heading: "No bookmarks to show",
    description: "Posts you save will show up here.",
  },
  lists: {
    title: "Lists",
    icon: List,
    heading: "No lists to show",
    description: "Lists you made or follow will show up here.",
  },
  profile: {
    title: "Profile",
    icon: UserRound,
    heading: "Your profile",
    description: "Your posts, replies and media will show up here.",
  },
};

function viewed(view: View): Upcoming {
  if (view.kind === "post")
    return {
      title: "Post",
      icon: MessageSquareText,
      heading: "A post and its replies",
      description: "The post and the conversation under it will show up here.",
    };
  return {
    title: `@${view.handle}`,
    icon: UserRound,
    heading: "A profile",
    description: "Their posts, replies and media will show up here.",
  };
}

function Pending({ upcoming }: { upcoming: Upcoming }) {
  const Icon = upcoming.icon;
  return (
    <Screen title={upcoming.title} label={upcoming.title}>
      <div className="pt-space-16">
        <EmptyState
          icon={<Icon size={iconSize.large} strokeWidth={stroke.regular} aria-hidden="true" />}
          title={upcoming.heading}
          description={upcoming.description}
        />
      </div>
    </Screen>
  );
}

export const Screens = memo(function Screens() {
  const { destination, stack } = useRoute();
  const view = stack.at(-1);
  const isHomeShown = destination === "home" && view === undefined;
  return (
    <>
      <div
        className={classes("absolute inset-0", !isHomeShown && "[content-visibility:hidden]")}
        inert={!isHomeShown}
      >
        <Timeline />
      </div>
      {view ? (
        <Pending upcoming={viewed(view)} key={stack.length} />
      ) : destination === "home" ? null : (
        <Pending upcoming={destinations[destination]} key={destination} />
      )}
    </>
  );
});
