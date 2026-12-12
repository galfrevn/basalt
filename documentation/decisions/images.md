# Images

## Status

Accepted.

## Context

Avatars, photos, video posters and banners loaded straight from the site's media hosts in the
interface webview. The contract picked one variant per post from the number of media slots
(large for one photo, medium for a grid, 200 pixels for a 40-pixel avatar), so most images were
larger than the pixels they covered, and every launch fetched them again from the network.

## Decision

- The interface asks for every image with `transport.image(address, size)`: the original
  address and the length in CSS pixels that the image's longer side is drawn at. The size comes
  from the slot: avatars and thumbnails use their token sizes, mirrored in
  `ui/src/styles/images.ts` and checked against `globals.css` by a test; photos and posters use the
  length that covers their grid cell with `object-fit: cover`, measured against the column width,
  which is an upper bound of the media box in every context, so a slot is never under-served.
  Profile and list banners span the content area, which grows with the window, so they ask for
  the screen width, the widest that area can be. The viewer asks for the photo's natural size.
- In the app the address becomes `media://localhost/?address=…&size=…&density=…`, served by a
  Tauri asynchronous URI scheme. In the browser preview, which has no Tauri, it stays the plain
  address.
- The engine multiplies the size by the device pixel ratio. The contract owns the media hosts and
  their variants: only `https` addresses on its two media hosts are accepted, and it picks the
  smallest variant whose bound covers the pixels (photo and poster sizes small, medium, large and
  orig; avatar squares from 24 to 400 pixels; banner widths from 300 to 1500 pixels). Link
  preview images keep the variant their card chose, see [previews.md](previews.md). Any other
  address is refused before a request is made.
- The engine's `ImageCache` stores each variant once in `images/` under the app cache folder,
  named by a 128-bit FNV-1a hash of its address. Concurrent requests for one variant share a single
  download. Files are written to a partial name and renamed, and only bytes recognized as JPEG,
  PNG, GIF or WebP are stored or served. The cache keeps at most `IMAGE_BUDGET`, 512 MB, and
  evicts the least recently used files beyond it; a read refreshes a file's modification time, so
  the order survives a restart.
- Requests are answered on Tauri's blocking pool, never on the main thread, with
  `Cache-Control: public, max-age=31536000, immutable`, so WebKit's memory cache reuses decoded
  images, and with `Access-Control-Allow-Origin: *`, so copying a photo can draw it to a canvas.
- Downloads use an ephemeral `NSURLSession` with no URL cache and no cookies. It is the same
  networking stack WebKit used for these images before and is already linked through the webview,
  so no crate was added to the lock file. The assistant's own client is not reused: it streams
  answers from model servers and lives in an optional crate the image path should not depend on.
- Images in virtualized rows load eagerly: the virtualizer already mounts only the rows within one
  viewport of the visible area, and a lazy image would wait until it entered the viewport, which
  shows its placeholder while scrolling. Images in lists that are not virtualized, such as the
  filtered panel, load lazily. Every image decodes asynchronously over a placeholder token.
- The viewer removes the full-size photo's source when it closes, so WebKit can release the
  decoded bitmap without waiting for garbage collection. The copied photo is released after it
  is drawn. Feed rows create no `Image` objects or object URLs; their images leave with the row.

## Consequences

- Measured on the preview's Home feed at a device pixel ratio of 2, with each variant replaced
  by a stand-in JPEG of the dimensions that variant has, because the preview cannot reach the
  media hosts. The first screen (eight rows, nine images) went from 573 KB and 3.8 million
  decoded pixels to 461 KB and 2.9 million, 20 percent fewer bytes. Avatars account for most of
  it: seven 40-pixel avatars now take the 96-pixel square instead of the 200-pixel one, 50 KB to
  19 KB, and the single landscape photo takes medium instead of large. The whole feed (28 rows)
  went from 2.83 MB to 2.07 MB, 27 percent fewer, as grid cells drop from medium to small.
  Decoding the whole feed's images in headless Chrome took a median of 220 ms before and 166 ms
  after over nine runs on a loaded machine; the first screen's 36 ms and 30 ms overlap within
  their spread.
- After the first download an image is read from disk: the same photo was served again in
  0.15 ms against 577 ms for the download that eight concurrent requests shared.
- The column width is an upper bound, so a slot narrower than the column can take one variant
  larger than it needs: a single portrait photo drawn 516 pixels wide asks for the original
  instead of large.
- Video files stream through the `video` protocol described in `video.md`; only their posters are
  cached here.
- A variant the host does not offer fails like any missing image, and the avatar falls back to
  its initials. The variant names are verified only by the contract tests.
- The cache folder can be deleted at any time; the next request downloads again.
