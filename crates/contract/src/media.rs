use basalt_model::{Media, Photo, Video};
use url::Url;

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
            original: original_photo_address(&picture),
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
    use super::original_photo_address;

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
}
