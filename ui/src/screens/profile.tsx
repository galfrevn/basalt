import type { Profile, Surface } from "@basalt/sdk";
import { memo } from "react";
import { Avatar } from "@/components/arc/avatar/avatar";
import { SizedImage } from "@/components/image";
import { useHost, useProfile, useSurfaceFeed } from "@/host/context";
import { Screen } from "@/shell/screen";
import { Timeline } from "@/timeline/timeline";
import { compactNumber } from "@/timeline/number";
import { Fragments } from "@/timeline/text";
import { monthAndYear } from "@/timeline/time";
import { classes } from "@/styles/classes";
import { stroke, iconSize } from "@/styles/icons";
import { avatarSize, widestPane } from "@/styles/images";
import { Empty, Unopened } from "./empty";
import { MediaFeed } from "./grid";
import { SurfaceTabs } from "./tabs";
import { Verified } from "@/components/verified";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

const grouped = new Intl.NumberFormat("en-US");

function postsLabel(profile: Profile): string {
  return `${grouped.format(profile.posts)} ${profile.posts === 1 ? "post" : "posts"}`;
}

function mediaLabel(profile: Profile): string {
  return `${grouped.format(profile.mediaPosts)} photos and videos`;
}

function Banner({ profile }: { profile: Profile }) {
  return (
    <div className="mx-space-4 mt-space-4 aspect-profile-banner overflow-hidden rounded-media bg-surface-muted shadow-hairline">
      {profile.banner && (
        <SizedImage
          className="size-full object-cover"
          address={profile.banner}
          size={widestPane()}
          alt=""
        />
      )}
    </div>
  );
}

function Face({ profile }: { profile: Profile }) {
  const host = useHost();
  return (
    <Avatar
      className="size-avatar-profile! border-0! bg-placeholder! text-2xl! shadow-avatar-ring"
      name={profile.name}
      {...(profile.avatar ? { src: host.transport.image(profile.avatar, avatarSize.profile) } : {})}
    />
  );
}

function BrowseProfile({ profile, isSmall = false }: { profile: Profile; isSmall?: boolean }) {
  const host = useHost();
  return (
    <button
      className={classes(
        "pressable flex shrink-0 cursor-pointer items-center gap-snug rounded-pill px-tab-inset text-sm whitespace-nowrap text-foreground shadow-ring transition-colors ease-standard hover:bg-control-hover motion-reduce:transition-none",
        isSmall ? "h-title-action font-semibold" : "h-control font-medium",
      )}
      type="button"
      onClick={() => void host.links.open(profile.permalink)}
    >
      Open in browser
      <Icon
        glyph={glyph.outward}
        size={iconSize.action}
        strokeWidth={stroke.regular}
        aria-hidden="true"
      />
    </button>
  );
}

function Metadata({ profile }: { profile: Profile }) {
  const host = useHost();
  const website = profile.website;
  const icon = "size-icon-action shrink-0";
  return (
    <div className="flex flex-wrap items-center gap-x-space-4 gap-y-space-1 text-sm text-muted">
      {profile.location && (
        <span className="flex items-center gap-space-1">
          <Icon
            glyph={glyph.location}
            className={icon}
            strokeWidth={stroke.regular}
            aria-hidden="true"
          />
          {profile.location}
        </span>
      )}
      {website && (
        <a
          href={website.target}
          className="flex min-w-0 items-center gap-space-1 text-link underline-offset-2 hover:underline"
          onClick={(event) => {
            event.preventDefault();
            void host.links.open(website.target);
          }}
        >
          <Icon
            glyph={glyph.link}
            className={icon}
            strokeWidth={stroke.regular}
            aria-hidden="true"
          />
          <span className="truncate">{website.label}</span>
        </a>
      )}
      {profile.joinedAt && (
        <span className="flex items-center gap-space-1">
          <Icon
            glyph={glyph.calendar}
            className={icon}
            strokeWidth={stroke.regular}
            aria-hidden="true"
          />
          {`Joined ${monthAndYear(profile.joinedAt)}`}
        </span>
      )}
    </div>
  );
}

function Counts({ profile }: { profile: Profile }) {
  return (
    <div className="flex items-center gap-space-5 text-sm tabular-nums text-muted">
      <span>
        <strong className="font-semibold text-foreground">
          {compactNumber(profile.following)}
        </strong>{" "}
        Following
      </span>
      <span>
        <strong className="font-semibold text-foreground">
          {compactNumber(profile.followers)}
        </strong>{" "}
        Followers
      </span>
    </div>
  );
}

const ProfileHeader = memo(function ProfileHeader({ profile }: { profile: Profile }) {
  return (
    <div>
      <Banner profile={profile} />
      <div className="flex flex-col gap-space-3 px-space-10">
        <div className="-mt-[calc(var(--spacing-avatar-profile)/2)] flex items-end justify-between">
          <Face profile={profile} />
          <BrowseProfile profile={profile} />
        </div>
        <div className="flex flex-col gap-badge-gap">
          <div className="flex items-center gap-snug">
            <h2 className="min-w-0 truncate text-2xl font-semibold tracking-display text-foreground">
              {profile.name}
            </h2>
            {profile.isVerified && <Verified className="size-badge" />}
          </div>
          <div className="flex flex-wrap items-center gap-space-2">
            <span className="min-w-0 truncate text-label text-muted">@{profile.handle}</span>
            {profile.isFollowingReader && (
              <span className="rounded-media-badge bg-background px-snug py-badge-gap text-key font-semibold text-secondary">
                Follows you
              </span>
            )}
          </div>
        </div>
        {profile.bio.length > 0 && (
          <p className="whitespace-pre-wrap wrap-break-word text-base text-foreground">
            <Fragments fragments={profile.bio} />
          </p>
        )}
        <Metadata profile={profile} />
        <Counts profile={profile} />
      </div>
      <div className="mt-space-4 h-divider bg-border-subtle" />
    </div>
  );
});

const MediaHeader = memo(function MediaHeader({ profile }: { profile: Profile }) {
  const host = useHost();
  return (
    <div className="flex items-center gap-space-3 border-b border-border-subtle px-space-4 py-space-3">
      <Avatar
        className="size-avatar-row! shrink-0 border-0! bg-placeholder! text-sm!"
        name={profile.name}
        {...(profile.avatar ? { src: host.transport.image(profile.avatar, avatarSize.row) } : {})}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="flex min-w-0 items-center gap-badge-gap">
          <span className="min-w-0 truncate text-base font-semibold text-foreground">
            {profile.name}
          </span>
          {profile.isVerified && <Verified className="size-verified" />}
        </span>
        <span className="truncate text-xs text-muted">{mediaLabel(profile)}</span>
      </div>
      <BrowseProfile profile={profile} isSmall />
    </div>
  );
});

function ProfilePlaceholder() {
  return (
    <div role="status">
      <span className="sr-only">Loading profile</span>
      <div className="mx-space-4 mt-space-4 aspect-profile-banner rounded-media bg-placeholder motion-safe:animate-pulse" />
      <div className="flex flex-col gap-space-3 px-space-10" aria-hidden="true">
        <div className="-mt-[calc(var(--spacing-avatar-profile)/2)] size-avatar-profile rounded-pill bg-placeholder shadow-avatar-ring motion-safe:animate-pulse" />
        <span className="h-space-4 w-profile-placeholder-name rounded-pill bg-placeholder motion-safe:animate-pulse" />
        <span className="h-space-3 w-profile-placeholder-handle rounded-pill bg-placeholder motion-safe:animate-pulse" />
        <span className="h-space-3 w-profile-placeholder-bio rounded-pill bg-placeholder motion-safe:animate-pulse" />
      </div>
      <div className="mt-space-4 h-divider bg-border-subtle" />
    </div>
  );
}

function OpenedProfile({ surface }: { surface: Extract<Surface, { kind: "profile" }> }) {
  const profile = useProfile(surface.handle);
  const feed = useSurfaceFeed(surface);
  const isHeaderLoading = profile === null && (feed === null || feed.status === "loading");
  const title = profile?.name ?? `@${surface.handle}`;
  const tabs = <SurfaceTabs surface={surface} label="Profile" />;
  if (surface.tab === "media")
    return (
      <Screen
        title={title}
        label={title}
        tabs={tabs}
        {...(profile ? { subtitle: postsLabel(profile) } : {})}
      >
        <MediaFeed
          surface={surface}
          label={title}
          {...(profile ? { header: <MediaHeader profile={profile} /> } : {})}
          empty={
            <Empty
              icon={glyph.picture}
              heading="No media yet"
              description="Their photos and videos will show up here."
            />
          }
        />
      </Screen>
    );
  return (
    <Timeline
      surface={surface}
      title={title}
      tabs={tabs}
      {...(profile ? { subtitle: postsLabel(profile) } : {})}
      header={
        isHeaderLoading ? (
          <ProfilePlaceholder />
        ) : profile ? (
          <ProfileHeader profile={profile} />
        ) : null
      }
      empty={
        <Empty
          icon={glyph.person}
          heading="A profile"
          description="Their posts, replies and media will show up here."
        />
      }
    />
  );
}

export function ProfileScreen({
  surface,
}: {
  surface: Extract<Surface, { kind: "profile" }> | null;
}) {
  if (surface === null)
    return (
      <Unopened
        title="Profile"
        icon={glyph.person}
        heading="Your profile"
        description="Your posts, replies and media will show up here."
      />
    );
  return <OpenedProfile surface={surface} />;
}
