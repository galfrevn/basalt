use url::Url;

use super::error::VideoError;
use crate::image::{DENSITIES, LARGEST_SIZE};

#[derive(Clone, Debug, PartialEq)]
pub struct VideoRequest {
    variants: Vec<String>,
    size: u32,
    density: f64,
}

impl VideoRequest {
    pub fn parse(uri: &str) -> Result<Self, VideoError> {
        let parsed = Url::parse(uri).map_err(|_| VideoError::Malformed)?;
        let mut variants = Vec::new();
        let mut size = None;
        let mut density = None;
        for (name, value) in parsed.query_pairs() {
            match name.as_ref() {
                "variant" if !value.is_empty() => variants.push(value.into_owned()),
                "size" => size = value.parse::<u32>().ok(),
                "density" => density = value.parse::<f64>().ok(),
                _ => {}
            }
        }
        if variants.is_empty() {
            return Err(VideoError::Malformed);
        }
        Ok(Self {
            variants,
            size: size
                .filter(|size| (1..=LARGEST_SIZE).contains(size))
                .ok_or(VideoError::Malformed)?,
            density: density
                .filter(|density| DENSITIES.contains(density))
                .ok_or(VideoError::Malformed)?,
        })
    }

    pub(crate) fn variants(&self) -> &[String] {
        &self.variants
    }

    pub(crate) fn pixels(&self) -> u32 {
        (f64::from(self.size) * self.density).ceil() as u32
    }
}
