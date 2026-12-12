use url::Url;

const SECURE_SCHEME: &str = "https";
const HOST: &str = "video.twimg.com";
pub(crate) const REFERRER: &str = "https://x.com/";

struct Candidate<'a> {
    address: &'a str,
    bound: u32,
}

pub(crate) fn video_variant(variants: &[String], pixels: u32) -> Option<String> {
    let mut candidates: Vec<Candidate> = variants
        .iter()
        .filter_map(|address| {
            Some(Candidate {
                address,
                bound: bound(address)?,
            })
        })
        .collect();
    candidates.sort_by_key(|candidate| candidate.bound);
    candidates
        .iter()
        .find(|candidate| candidate.bound >= pixels)
        .or_else(|| candidates.last())
        .map(|candidate| candidate.address.to_owned())
}

fn bound(address: &str) -> Option<u32> {
    let parsed = Url::parse(address).ok()?;
    if parsed.scheme() != SECURE_SCHEME
        || parsed.port().is_some()
        || parsed.host_str() != Some(HOST)
    {
        return None;
    }
    let dimensions = parsed
        .path_segments()?
        .filter_map(|segment| dimensions(segment.split('.').next()?))
        .next_back();
    Some(dimensions.map_or(u32::MAX, |(width, height)| width.max(height)))
}

fn dimensions(segment: &str) -> Option<(u32, u32)> {
    let (width, height) = segment.split_once('x')?;
    Some((width.parse().ok()?, height.parse().ok()?))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn variants() -> Vec<String> {
        [
            "https://video.twimg.com/ext_tw_video/7/pu/vid/avc1/480x270/small.mp4?tag=12",
            "https://video.twimg.com/ext_tw_video/7/pu/vid/avc1/640x360/medium.mp4?tag=12",
            "https://video.twimg.com/ext_tw_video/7/pu/vid/avc1/1280x720/large.mp4?tag=12",
            "https://video.twimg.com/ext_tw_video/7/pu/vid/avc1/1920x1080/full.mp4?tag=12",
        ]
        .map(String::from)
        .to_vec()
    }

    #[test]
    fn the_smallest_variant_whose_longer_side_covers_the_pixels_is_chosen() {
        assert_eq!(
            video_variant(&variants(), 1100).as_deref(),
            Some("https://video.twimg.com/ext_tw_video/7/pu/vid/avc1/1280x720/large.mp4?tag=12")
        );
        assert_eq!(
            video_variant(&variants(), 400).as_deref(),
            Some("https://video.twimg.com/ext_tw_video/7/pu/vid/avc1/480x270/small.mp4?tag=12")
        );
    }

    #[test]
    fn pixels_beyond_every_variant_take_the_largest() {
        assert_eq!(
            video_variant(&variants(), 4000).as_deref(),
            Some("https://video.twimg.com/ext_tw_video/7/pu/vid/avc1/1920x1080/full.mp4?tag=12")
        );
    }

    #[test]
    fn a_portrait_variant_is_measured_by_its_height() {
        let portrait = vec![
            String::from("https://video.twimg.com/amplify_video/9/vid/avc1/320x568/a.mp4"),
            String::from("https://video.twimg.com/amplify_video/9/vid/avc1/720x1280/b.mp4"),
        ];
        assert_eq!(
            video_variant(&portrait, 600).as_deref(),
            Some("https://video.twimg.com/amplify_video/9/vid/avc1/720x1280/b.mp4")
        );
    }

    #[test]
    fn a_variant_without_dimensions_is_still_played() {
        let looping = vec![String::from(
            "https://video.twimg.com/tweet_video/Celebration.mp4",
        )];
        assert_eq!(
            video_variant(&looping, 300).as_deref(),
            Some("https://video.twimg.com/tweet_video/Celebration.mp4")
        );
    }

    #[test]
    fn an_address_off_the_video_host_is_never_chosen() {
        let mixed = vec![
            String::from("http://video.twimg.com/vid/avc1/480x270/plain.mp4"),
            String::from("https://video.twimg.com:8443/vid/avc1/640x360/port.mp4"),
            String::from("https://example.com/vid/avc1/640x360/elsewhere.mp4"),
            String::from("https://video.twimg.com/vid/avc1/1280x720/kept.mp4"),
        ];
        assert_eq!(
            video_variant(&mixed, 100).as_deref(),
            Some("https://video.twimg.com/vid/avc1/1280x720/kept.mp4")
        );
        assert_eq!(video_variant(&mixed[..3], 100), None);
        assert_eq!(video_variant(&[], 100), None);
    }
}
