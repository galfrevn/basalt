use basalt_model::{Media, Photo, Video};
use url::Url;

use crate::wire::media::WireMedia;

const MP4: &str = "video/mp4";

pub(crate) fn parse_media(entities: &[WireMedia]) -> Vec<Media> {
    let mut media: Vec<Media> = entities.iter().filter_map(parse_one_media).collect();
    let size = if media.len() == 1 { "large" } else { "medium" };
    for item in &mut media {
        match item {
            Media::Photo(photo) => photo.source = sized_address(&photo.source, size),
            Media::Video(video) => video.poster = sized_address(&video.poster, size),
        }
    }
    media
}

pub(crate) fn sized_address(address: &str, size: &str) -> String {
    let Ok(mut address) = url::Url::parse(address) else {
        return address.to_owned();
    };
    let parameters: Vec<(String, String)> = address
        .query_pairs()
        .filter(|(name, _)| name != "name")
        .map(|(name, value)| (name.into_owned(), value.into_owned()))
        .collect();
    address
        .query_pairs_mut()
        .clear()
        .extend_pairs(parameters)
        .append_pair("name", size);
    address.into()
}

fn parse_one_media(entity: &WireMedia) -> Option<Media> {
    let (width, height) = entity
        .original_info
        .as_ref()
        .map_or((0, 0), |info| (info.width, info.height));
    let picture = entity.media_url_https.clone()?;
    match entity.kind.as_str() {
        "photo" => Some(Media::Photo(Photo {
            original: original_photo_address(&picture),
            source: picture,
            width,
            height,
            description: entity.ext_alt_text.clone(),
        })),
        "video" | "animated_gif" => {
            let mut playable: Vec<_> = entity
                .video_info
                .iter()
                .flat_map(|video_info| &video_info.variants)
                .filter(|variant| variant.content_type.as_deref() == Some(MP4))
                .collect();
            playable.sort_by_key(|variant| variant.bitrate.unwrap_or(0));
            let variants: Vec<String> = playable
                .into_iter()
                .map(|variant| variant.url.clone())
                .collect();
            Some(Media::Video(Video {
                source: variants.last()?.clone(),
                variants,
                poster: picture,
                width,
                height,
                duration_seconds: entity
                    .video_info
                    .as_ref()
                    .and_then(|video_info| video_info.duration_millis)
                    .map(whole_seconds)
                    .filter(|seconds| *seconds > 0),
                is_looping: entity.kind == "animated_gif",
            }))
        }
        _ => None,
    }
}

fn whole_seconds(milliseconds: u64) -> u32 {
    u32::try_from(milliseconds / 1000).unwrap_or(u32::MAX)
}

fn original_photo_address(address: &str) -> String {
    let Ok(mut parsed) = Url::parse(address) else {
        return address.to_owned();
    };
    let parameters: Vec<(String, String)> = parsed
        .query_pairs()
        .filter(|(name, _)| name != "name")
        .map(|(name, value)| (name.into_owned(), value.into_owned()))
        .collect();
    parsed.set_query(None);
    parsed
        .query_pairs_mut()
        .extend_pairs(parameters)
        .append_pair("name", "orig");
    parsed.into()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_original_photo_address_replaces_the_size_and_keeps_other_parameters() {
        assert_eq!(
            original_photo_address("https://media.example.com/photo?format=jpg&name=small#view"),
            "https://media.example.com/photo?format=jpg&name=orig#view"
        );
    }

    #[test]
    fn an_original_photo_address_adds_the_size_when_absent() {
        assert_eq!(
            original_photo_address("https://media.example.com/photo.jpg"),
            "https://media.example.com/photo.jpg?name=orig"
        );
    }

    fn photo(address: &str) -> WireMedia {
        serde_json::from_value(serde_json::json!({ "type": "photo", "media_url_https": address }))
            .unwrap()
    }

    #[test]
    fn a_single_photo_requests_a_large_variant() {
        let media = parse_media(&[photo(
            "https://media.example.org/photo.jpg?format=jpg&name=orig",
        )]);
        let Media::Photo(photo) = &media[0] else {
            panic!("expected a photo")
        };
        assert_eq!(
            photo.source,
            "https://media.example.org/photo.jpg?format=jpg&name=large"
        );
    }

    fn clip(duration: Option<u64>) -> WireMedia {
        let mut video_info = serde_json::json!({
            "variants": [{ "url": "https://video.example.com/clip.mp4", "content_type": MP4 }]
        });
        if let Some(milliseconds) = duration {
            video_info["duration_millis"] = serde_json::json!(milliseconds);
        }
        serde_json::from_value(serde_json::json!({
            "type": "video",
            "media_url_https": "https://media.example.org/poster.jpg",
            "video_info": video_info
        }))
        .unwrap()
    }

    #[test]
    fn a_video_lasts_the_whole_seconds_of_its_duration() {
        let media = parse_media(&[clip(Some(129_600))]);
        let Media::Video(video) = &media[0] else {
            panic!("expected a video")
        };
        assert_eq!(video.duration_seconds, Some(129));
    }

    #[test]
    fn a_video_without_a_duration_or_shorter_than_a_second_carries_none() {
        for duration in [None, Some(0), Some(400)] {
            let media = parse_media(&[clip(duration)]);
            let Media::Video(video) = &media[0] else {
                panic!("expected a video")
            };
            assert_eq!(video.duration_seconds, None);
        }
    }

    #[test]
    fn a_grid_requests_medium_variants_for_each_photo() {
        let media = parse_media(&[
            photo("https://media.example.org/one.jpg"),
            photo("https://media.example.org/two.jpg"),
        ]);
        let Media::Photo(photo) = &media[0] else {
            panic!("expected a photo")
        };
        assert_eq!(
            photo.source,
            "https://media.example.org/one.jpg?name=medium"
        );
    }
}
