import type { Profile, Surface } from "@basalt/sdk";
import { BadgeCheck, CalendarDays, Link, MapPin, UserRound } from "lucide-react";
import { memo } from "react";
import { Avatar } from "@/components/arc/avatar/avatar";
import { Badge } from "@/components/arc/badge/badge";
import { SizedImage } from "@/components/image";
import { useHost, useProfile, useSnapshotValue, useSurfaceFeed } from "@/host/context";
import { Timeline } from "@/timeline/timeline";
import { compactNumber } from "@/timeline/number";
import { Fragments } from "@/timeline/text";
import { monthAndYear } from "@/timeline/time";
import { classes } from "@/styles/classes";
import { stroke } from "@/styles/icons";
import { avatarSize, columnWidth } from "@/styles/images";
import { Empty, Unopened } from "./empty";
import { SurfaceTabs } from "./tabs";

function Banner({ profile }: { profile: Profile }) {
  const width = useSnapshotValue((snapshot) => columnWidth[snapshot.preferences.layout.width]);
  return (
    <div className="aspect-profile-banner w-full overflow-hidden bg-surface-muted">
      {profile.banner && (
        <SizedImage
          className="size-full object-cover"
          address={profile.banner}
          size={width}
          alt=""
        />
      )}
    </div>
  );
}

function Face({ profile }: { profile: Profile }) {
  const host = useHost();
  return (
    <div className="rounded-pill bg-background p-avatar-ring">
      <Avatar
        className="size-avatar-profile! border-0! text-3xl!"
        name={profile.name}
        {...(profile.avatar
          ? { src: host.transport.image(profile.avatar, avatarSize.profile) }
          : {})}
      />
    </div>
  );
}

function Metadata({ profile }: { profile: Profile }) {
  const host = useHost();
  const website = profile.website;
  const icon = "size-icon-action shrink-0";
  const metaIcon = classes(icon, "text-muted");
  const linkIcon = classes(icon, "text-link");
  return (
    <div className="mt-space-3 flex flex-wrap items-center gap-x-space-4 gap-y-space-1 text-base text-secondary">
      {profile.location && (
        <span className="flex items-center gap-space-1">
          <MapPin className={metaIcon} strokeWidth={stroke.regular} aria-hidden="true" />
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
          <Link className={linkIcon} strokeWidth={stroke.regular} aria-hidden="true" />
          <span className="truncate">{website.label}</span>
        </a>
      )}
      {profile.joinedAt && (
        <span className="flex items-center gap-space-1">
          <CalendarDays className={metaIcon} strokeWidth={stroke.regular} aria-hidden="true" />
          {`Joined ${monthAndYear(profile.joinedAt)}`}
        </span>
      )}
    </div>
  );
}

function Counts({ profile }: { profile: Profile }) {
  return (
    <div className="mt-space-3 flex items-center gap-space-4 text-base text-secondary">
      <span>
        <strong className="font-bold text-foreground">{compactNumber(profile.following)}</strong>{" "}
        Following
      </span>
      <span>
        <strong className="font-bold text-foreground">{compactNumber(profile.followers)}</strong>{" "}
        Followers
      </span>
    </div>
  );
}

const ProfileHeader = memo(function ProfileHeader({ profile }: { profile: Profile }) {
  return (
    <div className="border-b border-border">
      <Banner profile={profile} />
      <div className="reading-padding pb-space-4">
        <div className="-mt-[calc(var(--spacing-avatar-profile)/2)] flex items-end justify-between">
          <Face profile={profile} />
        </div>
        <div className="mt-space-3 flex flex-col gap-space-1">
          <div className="flex items-center gap-badge-gap">
            <h2 className="min-w-0 truncate text-2xl font-bold text-foreground">{profile.name}</h2>
            {profile.isVerified && (
              <BadgeCheck
                className="size-badge shrink-0 text-background"
                fill="var(--accent)"
                strokeWidth={stroke.strong}
                role="img"
                aria-label="Verified"
              />
            )}
          </div>
          <div className="flex flex-wrap items-center gap-space-2 text-base text-secondary">
            <span className="min-w-0 truncate">@{profile.handle}</span>
            {profile.isFollowingReader && (
              <Badge tone="neutral" size="sm" pill>
                Follows you
              </Badge>
            )}
          </div>
        </div>
        {profile.bio.length > 0 && (
          <p className="mt-space-3 text-base text-foreground">
            <span className="whitespace-pre-wrap wrap-break-word">
              <Fragments fragments={profile.bio} />
            </span>
          </p>
        )}
        <Metadata profile={profile} />
        <Counts profile={profile} />
      </div>
    </div>
  );
});

function ProfilePlaceholder() {
  return (
    <div className="border-b border-border" role="status">
      <span className="sr-only">Loading profile</span>
      <div className="aspect-profile-banner w-full bg-placeholder motion-safe:animate-pulse" />
      <div className="reading-padding pb-space-4">
        <div className="-mt-[calc(var(--spacing-avatar-profile)/2)]">
          <div className="w-fit rounded-pill bg-background p-avatar-ring">
            <div className="size-avatar-profile rounded-pill bg-placeholder motion-safe:animate-pulse" />
          </div>
        </div>
        <div className="mt-space-4 flex flex-col gap-space-2" aria-hidden="true">
          <span className="h-space-4 w-profile-placeholder-name rounded-pill bg-placeholder motion-safe:animate-pulse" />
          <span className="h-space-3 w-profile-placeholder-handle rounded-pill bg-placeholder motion-safe:animate-pulse" />
          <span className="h-space-3 w-profile-placeholder-bio rounded-pill bg-placeholder motion-safe:animate-pulse" />
        </div>
      </div>
    </div>
  );
}

function OpenedProfile({ surface }: { surface: Extract<Surface, { kind: "profile" }> }) {
  const profile = useProfile(surface.handle);
  const feed = useSurfaceFeed(surface);
  const isHeaderLoading = profile === null && (feed === null || feed.status === "loading");
  return (
    <Timeline
      surface={surface}
      title={profile?.name ?? `@${surface.handle}`}
      header={
        <>
          {isHeaderLoading ? (
            <ProfilePlaceholder />
          ) : profile ? (
            <ProfileHeader profile={profile} />
          ) : null}
          <div className="border-b border-border pt-space-2">
            <SurfaceTabs surface={surface} label="Profile" />
          </div>
        </>
      }
      empty={
        <Empty
          icon={UserRound}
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
        icon={UserRound}
        heading="Your profile"
        description="Your posts, replies and media will show up here."
      />
    );
  return <OpenedProfile surface={surface} />;
}
