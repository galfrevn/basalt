use basalt_model::{Preview, PreviewImage};
use url::Url;

use crate::wire::card::{WireImageValue, WireLegacyCard};
use crate::wire::entities::WireUrl;

const LARGE_CARD: &str = "summary_large_image";
const SUMMARY_CARD: &str = "summary";
const LARGE_IMAGES: [&str; 2] = ["summary_photo_image", "photo_image_full_size"];
const THUMBNAIL_IMAGES: [&str; 1] = ["thumbnail_image"];
const LARGE_IMAGE_WIDTH: u32 = 1040;
const THUMBNAIL_IMAGE_SIDE: u32 = 224;
const WEB_SCHEMES: [&str; 2] = ["http", "https"];
const SECURE_SCHEME: &str = "https";
const WORLD_WIDE_WEB: &str = "www.";

pub(crate) fn build_preview<'a>(
    card: &WireLegacyCard,
    links: impl IntoIterator<Item = &'a WireUrl>,
) -> Option<Preview> {
    let short = text(card, "card_url").or(card.url.as_deref())?;
    let target = links
        .into_iter()
        .find(|link| link.url.as_deref() == Some(short))?
        .expanded_url
        .clone();
    let address = Url::parse(&target)
        .ok()
        .filter(|address| WEB_SCHEMES.contains(&address.scheme()))?;
    let domain = text(card, "domain")
        .or_else(|| text(card, "vanity_url"))
        .or_else(|| address.host_str())?
        .trim_start_matches(WORLD_WIDE_WEB)
        .to_owned();
    Some(Preview {
        title: text(card, "title")?.to_owned(),
        description: text(card, "description").map(String::from),
        image: image_of(card),
        domain,
        target,
    })
}

fn text<'a>(card: &'a WireLegacyCard, key: &str) -> Option<&'a str> {
    card.binding_values
        .iter()
        .find(|binding| binding.key == key)?
        .value
        .as_ref()?
        .string_value
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
}

fn image_of(card: &WireLegacyCard) -> Option<PreviewImage> {
    let thumbnail = || {
        covering(
            images(card, &THUMBNAIL_IMAGES),
            THUMBNAIL_IMAGE_SIDE,
            |image| image.width.min(image.height),
        )
        .map(|address| PreviewImage::Thumbnail { address })
    };
    match card.name.as_str() {
        LARGE_CARD => covering(images(card, &LARGE_IMAGES), LARGE_IMAGE_WIDTH, |image| {
            image.width
        })
        .map(|address| PreviewImage::Large { address })
        .or_else(thumbnail),
        SUMMARY_CARD => thumbnail(),
        _ => None,
    }
}

fn images<'a>(
    card: &'a WireLegacyCard,
    families: &'a [&str],
) -> impl Iterator<Item = &'a WireImageValue> {
    card.binding_values
        .iter()
        .filter(|binding| {
            families
                .iter()
                .any(|family| binding.key.starts_with(family))
        })
        .filter_map(|binding| binding.value.as_ref()?.image_value.as_ref())
        .filter(|image| {
            Url::parse(&image.url).is_ok_and(|address| address.scheme() == SECURE_SCHEME)
        })
}

fn covering<'a>(
    images: impl Iterator<Item = &'a WireImageValue>,
    needed: u32,
    length: fn(&WireImageValue) -> u32,
) -> Option<String> {
    let mut sorted: Vec<&WireImageValue> = images.collect();
    sorted.sort_by_key(|image| length(image));
    sorted
        .iter()
        .find(|image| length(image) >= needed)
        .or(sorted.last())
        .map(|image| image.url.clone())
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    const SHORT: &str = "https://short.example/c1";

    fn card(name: &str, bindings: serde_json::Value) -> WireLegacyCard {
        serde_json::from_value(json!({ "name": name, "url": SHORT, "binding_values": bindings }))
            .expect("a card")
    }

    fn link(expanded: &str) -> WireUrl {
        serde_json::from_value(json!({
            "url": SHORT,
            "expanded_url": expanded,
            "display_url": "example.org",
            "indices": [0, 24]
        }))
        .expect("a link")
    }

    fn titled() -> serde_json::Value {
        json!({ "key": "title", "value": { "string_value": "A title" } })
    }

    fn image(key: &str, address: &str, width: u32, height: u32) -> serde_json::Value {
        json!({ "key": key, "value": { "image_value": { "url": address, "width": width, "height": height } } })
    }

    #[test]
    fn a_card_for_a_link_the_post_does_not_hold_has_no_preview() {
        let card = card("summary", json!([titled()]));
        let elsewhere: WireUrl = serde_json::from_value(json!({
            "url": "https://short.example/other",
            "expanded_url": "https://example.org/other",
            "display_url": "example.org/other",
            "indices": [0, 27]
        }))
        .expect("a link");
        assert_eq!(build_preview(&card, [&elsewhere]), None);
    }

    #[test]
    fn a_card_that_leads_outside_the_web_has_no_preview() {
        let card = card("summary", json!([titled()]));
        assert_eq!(build_preview(&card, [&link("javascript:alert(1)")]), None);
    }

    #[test]
    fn the_domain_falls_back_to_the_host_of_the_target_without_its_prefix() {
        let card = card("summary", json!([titled()]));
        let preview =
            build_preview(&card, [&link("https://www.example.org/read")]).expect("a preview");
        assert_eq!(preview.domain, "example.org");
        assert_eq!(preview.description, None);
        assert_eq!(preview.image, None);
    }

    #[test]
    fn a_large_card_without_a_photo_shows_its_thumbnail_instead() {
        let card = card(
            "summary_large_image",
            json!([
                titled(),
                image(
                    "thumbnail_image",
                    "https://media.example.com/t.jpg",
                    280,
                    280
                )
            ]),
        );
        let preview = build_preview(&card, [&link("https://example.org")]).expect("a preview");
        assert_eq!(
            preview.image,
            Some(PreviewImage::Thumbnail {
                address: String::from("https://media.example.com/t.jpg")
            })
        );
    }

    #[test]
    fn an_image_on_an_insecure_address_is_left_out() {
        let card = card(
            "summary_large_image",
            json!([
                titled(),
                image(
                    "summary_photo_image",
                    "http://media.example.com/p.jpg",
                    1200,
                    628
                )
            ]),
        );
        let preview = build_preview(&card, [&link("https://example.org")]).expect("a preview");
        assert_eq!(preview.image, None);
    }

    #[test]
    fn the_widest_photo_is_used_when_none_covers_the_column() {
        let card = card(
            "summary_large_image",
            json!([
                titled(),
                image(
                    "summary_photo_image_large",
                    "https://media.example.com/800.jpg",
                    800,
                    419
                ),
                image(
                    "summary_photo_image",
                    "https://media.example.com/600.jpg",
                    600,
                    314
                )
            ]),
        );
        let preview = build_preview(&card, [&link("https://example.org")]).expect("a preview");
        assert_eq!(
            preview.image,
            Some(PreviewImage::Large {
                address: String::from("https://media.example.com/800.jpg")
            })
        );
    }
}
