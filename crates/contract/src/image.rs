use url::Url;

use crate::media::sized_address;

const SECURE_SCHEME: &str = "https";
const HOSTS: [&str; 2] = ["pbs.twimg.com", "abs.twimg.com"];
const AVATAR_PATH: &str = "/profile_images/";
const BANNER_PATH: &str = "/profile_banners/";
const CARD_PATH: &str = "/card_img/";
const SIZE_PARAMETER: &str = "name";

struct Variant {
    name: &'static str,
    bound: u32,
}

const NAMED: [Variant; 4] = [
    Variant {
        name: "small",
        bound: 680,
    },
    Variant {
        name: "medium",
        bound: 1200,
    },
    Variant {
        name: "large",
        bound: 2048,
    },
    Variant {
        name: "orig",
        bound: u32::MAX,
    },
];

const AVATARS: [Variant; 6] = [
    Variant {
        name: "_mini",
        bound: 24,
    },
    Variant {
        name: "_normal",
        bound: 48,
    },
    Variant {
        name: "_bigger",
        bound: 73,
    },
    Variant {
        name: "_x96",
        bound: 96,
    },
    Variant {
        name: "_200x200",
        bound: 200,
    },
    Variant {
        name: "_400x400",
        bound: 400,
    },
];

const BANNERS: [Variant; 4] = [
    Variant {
        name: "300x100",
        bound: 300,
    },
    Variant {
        name: "600x200",
        bound: 600,
    },
    Variant {
        name: "1080x360",
        bound: 1080,
    },
    Variant {
        name: "1500x500",
        bound: 1500,
    },
];

pub(crate) fn image_variant(address: &str, pixels: u32) -> Option<String> {
    let parsed = Url::parse(address).ok()?;
    let host = parsed.host_str()?;
    if parsed.scheme() != SECURE_SCHEME || parsed.port().is_some() || !HOSTS.contains(&host) {
        return None;
    }
    let path = parsed.path();
    if path.starts_with(CARD_PATH) {
        return Some(address.to_owned());
    }
    if path.starts_with(AVATAR_PATH) {
        return Some(avatar_variant(&parsed, pixels).unwrap_or_else(|| address.to_owned()));
    }
    if path.starts_with(BANNER_PATH) {
        return Some(banner_variant(&parsed, pixels).unwrap_or_else(|| address.to_owned()));
    }
    if parsed.query_pairs().any(|(name, _)| name == SIZE_PARAMETER) {
        return Some(sized_address(address, smallest(&NAMED, pixels)?.name));
    }
    Some(address.to_owned())
}

fn smallest(variants: &[Variant], pixels: u32) -> Option<&Variant> {
    variants
        .iter()
        .find(|variant| variant.bound >= pixels)
        .or_else(|| variants.last())
}

fn avatar_variant(address: &Url, pixels: u32) -> Option<String> {
    let path = address.path();
    let (folder, file) = path.rsplit_once('/')?;
    let (stem, extension) = file.rsplit_once('.')?;
    let base = AVATARS
        .iter()
        .find_map(|variant| stem.strip_suffix(variant.name))?;
    let chosen = smallest(&AVATARS, pixels)?.name;
    let mut sized = address.clone();
    sized.set_path(&format!("{folder}/{base}{chosen}.{extension}"));
    Some(sized.into())
}

fn banner_variant(address: &Url, pixels: u32) -> Option<String> {
    let path = address.path();
    let (folder, last) = path.rsplit_once('/')?;
    BANNERS.iter().find(|variant| variant.name == last)?;
    let chosen = smallest(&BANNERS, pixels)?.name;
    let mut sized = address.clone();
    sized.set_path(&format!("{folder}/{chosen}"));
    Some(sized.into())
}

#[cfg(test)]
mod tests {
    use super::*;

    const PHOTO: &str = "https://pbs.twimg.com/media/Photo123?format=jpg&name=orig";
    const AVATAR: &str = "https://pbs.twimg.com/profile_images/42/face_normal.jpg";
    const BANNER: &str = "https://pbs.twimg.com/profile_banners/42/1765000000/1500x500";

    #[test]
    fn a_photo_uses_the_smallest_named_size_that_covers_the_pixels() {
        assert_eq!(
            image_variant(PHOTO, 600).as_deref(),
            Some("https://pbs.twimg.com/media/Photo123?format=jpg&name=small")
        );
        assert_eq!(
            image_variant(PHOTO, 680).as_deref(),
            Some("https://pbs.twimg.com/media/Photo123?format=jpg&name=small")
        );
        assert_eq!(
            image_variant(PHOTO, 681).as_deref(),
            Some("https://pbs.twimg.com/media/Photo123?format=jpg&name=medium")
        );
        assert_eq!(
            image_variant(PHOTO, 2048).as_deref(),
            Some("https://pbs.twimg.com/media/Photo123?format=jpg&name=large")
        );
    }

    #[test]
    fn a_photo_larger_than_every_named_size_uses_the_original() {
        assert_eq!(
            image_variant(PHOTO, 4000).as_deref(),
            Some("https://pbs.twimg.com/media/Photo123?format=jpg&name=orig")
        );
    }

    #[test]
    fn a_video_poster_is_sized_like_a_photo() {
        assert_eq!(
            image_variant(
                "https://pbs.twimg.com/ext_tw_video_thumb/7/pu/img/frame.jpg?name=large",
                1100
            )
            .as_deref(),
            Some("https://pbs.twimg.com/ext_tw_video_thumb/7/pu/img/frame.jpg?name=medium")
        );
    }

    #[test]
    fn an_avatar_uses_the_smallest_square_that_covers_the_pixels() {
        assert_eq!(
            image_variant(AVATAR, 80).as_deref(),
            Some("https://pbs.twimg.com/profile_images/42/face_x96.jpg")
        );
        assert_eq!(
            image_variant(AVATAR, 40).as_deref(),
            Some("https://pbs.twimg.com/profile_images/42/face_normal.jpg")
        );
        assert_eq!(
            image_variant(
                "https://pbs.twimg.com/profile_images/42/face_200x200.png",
                268
            )
            .as_deref(),
            Some("https://pbs.twimg.com/profile_images/42/face_400x400.png")
        );
    }

    #[test]
    fn an_avatar_never_asks_for_more_than_the_largest_square() {
        assert_eq!(
            image_variant(AVATAR, 900).as_deref(),
            Some("https://pbs.twimg.com/profile_images/42/face_400x400.jpg")
        );
    }

    #[test]
    fn an_avatar_without_a_size_suffix_is_kept_as_it_is() {
        let original = "https://pbs.twimg.com/profile_images/42/face.jpg";
        assert_eq!(image_variant(original, 80).as_deref(), Some(original));
    }

    #[test]
    fn a_banner_uses_the_smallest_width_that_covers_the_pixels() {
        assert_eq!(
            image_variant(BANNER, 1200).as_deref(),
            Some("https://pbs.twimg.com/profile_banners/42/1765000000/1500x500")
        );
        assert_eq!(
            image_variant(BANNER, 1000).as_deref(),
            Some("https://pbs.twimg.com/profile_banners/42/1765000000/1080x360")
        );
    }

    #[test]
    fn a_link_preview_image_keeps_the_size_its_card_offered() {
        let card = "https://pbs.twimg.com/card_img/7/Card123?format=jpg&name=1200x628";
        assert_eq!(image_variant(card, 300).as_deref(), Some(card));
    }

    #[test]
    fn an_image_without_known_sizes_is_kept_as_it_is() {
        let default_avatar =
            "https://abs.twimg.com/sticky/default_profile_images/default_profile_normal.png";
        assert_eq!(
            image_variant(default_avatar, 80).as_deref(),
            Some(default_avatar)
        );
    }

    #[test]
    fn an_address_outside_the_media_hosts_is_refused() {
        assert_eq!(
            image_variant("https://media.example.org/photo.jpg?name=orig", 80),
            None
        );
        assert_eq!(
            image_variant("https://pbs.twimg.com.example.org/media/a?name=orig", 80),
            None
        );
        assert_eq!(
            image_variant("https://pbs.twimg.com:8443/media/a?name=orig", 80),
            None
        );
        assert_eq!(image_variant("file:///etc/hosts", 80), None);
        assert_eq!(image_variant("not an address", 80), None);
    }

    #[test]
    fn a_media_host_reached_without_encryption_is_refused() {
        assert_eq!(
            image_variant("http://pbs.twimg.com/media/Photo123?name=orig", 80),
            None
        );
    }
}
