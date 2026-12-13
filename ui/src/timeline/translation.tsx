import type { Fragment, Post, PostIdentifier, Translation } from "@basalt/sdk";
import { useHost, useSnapshotValue } from "@/host/context";
import { iconSize, stroke } from "@/styles/icons";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

export function useTranslation(post: PostIdentifier): Translation | null {
  return useSnapshotValue(
    (snapshot) => snapshot.translations.find((translation) => translation.post === post) ?? null,
  );
}

export function translatedText(post: Post, translation: Translation | null): Fragment[] {
  return translation?.phase === "shown" ? [{ kind: "text", text: translation.text }] : post.text;
}

export function Translating() {
  return (
    <p className="mt-space-1 text-base text-muted leading-body">
      Translating
      <span
        className="shimmer ml-space-2 inline-block h-shimmer-line w-shimmer rounded-pill"
        aria-hidden="true"
      />
    </p>
  );
}

function Caption({
  post,
  source,
  isOriginal,
}: {
  post: PostIdentifier;
  source: string | null;
  isOriginal: boolean;
}) {
  const host = useHost();
  return (
    <div className="mt-space-1 flex items-center gap-space-2 text-muted text-xs">
      <Icon
        glyph={glyph.languages}
        size={iconSize.glyph}
        strokeWidth={stroke.regular}
        aria-hidden="true"
      />
      <span className="min-w-0 truncate">
        {source === null ? "Translated by your model" : `Translated from ${source} by your model`}
      </span>
      <span aria-hidden="true">·</span>
      <button
        type="button"
        className="shrink-0 cursor-pointer text-link"
        onClick={(event) => {
          event.stopPropagation();
          void host.assistant.translate(post);
        }}
      >
        {isOriginal ? "Show translation" : "Show original"}
      </button>
    </div>
  );
}

export function Translate({ post, translation }: { post: Post; translation: Translation | null }) {
  const host = useHost();
  const isEnabled = useSnapshotValue(
    (snapshot) =>
      !snapshot.preferences.disabledPlugins.includes("assistant") &&
      post.language !== null &&
      post.language !== snapshot.preferences.assistant.language,
  );
  if (!isEnabled) return null;
  if (translation?.phase === "shown" || translation?.phase === "original")
    return (
      <Caption
        post={post.identifier}
        source={translation.source}
        isOriginal={translation.phase === "original"}
      />
    );
  if (translation?.phase === "translating") return null;
  return (
    <button
      type="button"
      className="mt-space-1 flex cursor-pointer items-center gap-snug self-start text-link text-xs"
      onClick={(event) => {
        event.stopPropagation();
        void host.assistant.translate(post.identifier);
      }}
    >
      <Icon
        glyph={glyph.languages}
        size={iconSize.glyph}
        strokeWidth={stroke.regular}
        aria-hidden="true"
      />
      {translation?.phase === "failed" ? "Translate post again" : "Translate post"}
    </button>
  );
}
