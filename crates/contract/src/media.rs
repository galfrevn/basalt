use basalt_model::{Media, Photo, Video};

use crate::wire::tweet::{WireExtendedEntities, WireMediaEntity};

pub(super) fn parse_media(extended_entities: Option<&WireExtendedEntities>) -> Vec<Media> {
    let Some(entities) = extended_entities else {
        return Vec::new();
    };

    entities.media.iter().filter_map(parse_one_media).collect()
}

fn parse_one_media(entity: &WireMediaEntity) -> Option<Media> {
    match entity.media_type.as_str() {
        "photo" => {
            let width = entity
                .original_info
                .as_ref()
                .and_then(|info| info.width)
                .unwrap_or(0);
            let height = entity
                .original_info
                .as_ref()
                .and_then(|info| info.height)
                .unwrap_or(0);
            Some(Media::Photo(Photo {
                source: entity.media_url_https.clone()?,
                width,
                height,
                description: entity.ext_alt_text.clone(),
            }))
        }
        "video" | "animated_gif" => {
            let source = entity
                .video_info
                .as_ref()
                .into_iter()
                .flat_map(|video_info| &video_info.variants)
                .filter(|variant| variant.content_type.as_deref() == Some("video/mp4"))
                .filter(|variant| variant.url.is_some())
                .max_by_key(|variant| variant.bitrate.unwrap_or(0))
                .and_then(|variant| variant.url.clone())?;

            let width = entity
                .original_info
                .as_ref()
                .and_then(|info| info.width)
                .unwrap_or(0);
            let height = entity
                .original_info
                .as_ref()
                .and_then(|info| info.height)
                .unwrap_or(0);
            let is_looping = entity.media_type == "animated_gif";

            Some(Media::Video(Video {
                source,
                poster: entity.media_url_https.clone()?,
                width,
                height,
                is_looping,
            }))
        }
        _ => None,
    }
}
