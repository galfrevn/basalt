use basalt_model::{Media, Photo, Video};

use crate::wire::media::WireMedia;

const MP4: &str = "video/mp4";

pub(crate) fn parse_media(entities: &[WireMedia]) -> Vec<Media> {
    entities.iter().filter_map(parse_one_media).collect()
}

fn parse_one_media(entity: &WireMedia) -> Option<Media> {
    let (width, height) = entity
        .original_info
        .as_ref()
        .map_or((0, 0), |info| (info.width, info.height));
    let picture = entity.media_url_https.clone()?;
    match entity.kind.as_str() {
        "photo" => Some(Media::Photo(Photo {
            source: picture,
            width,
            height,
            description: entity.ext_alt_text.clone(),
        })),
        "video" | "animated_gif" => {
            let source = entity
                .video_info
                .iter()
                .flat_map(|video_info| &video_info.variants)
                .filter(|variant| variant.content_type.as_deref() == Some(MP4))
                .max_by_key(|variant| variant.bitrate.unwrap_or(0))
                .map(|variant| variant.url.clone())?;
            Some(Media::Video(Video {
                source,
                poster: picture,
                width,
                height,
                is_looping: entity.kind == "animated_gif",
            }))
        }
        _ => None,
    }
}
