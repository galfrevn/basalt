import type { Author, Media, Post } from "@basalt/sdk";
import { avatarSize } from "@/styles/images";
import { sizedMedia } from "./slot";

type Image = (address: string, size: number) => string;

function avatarSource(author: Author, size: number, image: Image): string[] {
  return author.avatar ? [image(author.avatar, size)] : [];
}

function mediaSources(media: readonly Media[], width: number, image: Image): string[] {
  return sizedMedia(media, width).map(({ item, size }) =>
    image(item.kind === "photo" ? item.original : item.poster, size),
  );
}

export function postSources(post: Post, width: number, isLine: boolean, image: Image): string[] {
  if (isLine) return avatarSource(post.author, avatarSize.compact, image);
  return [
    ...avatarSource(post.author, avatarSize.regular, image),
    ...mediaSources(post.media, width, image),
    ...(post.quote
      ? [
          ...avatarSource(post.quote.author, avatarSize.small, image),
          ...mediaSources(post.quote.media, width, image),
        ]
      : []),
  ];
}
