use url::Url;

use super::error::ImageError;

pub(crate) const LARGEST_SIZE: u32 = 16_384;
pub(crate) const DENSITIES: std::ops::RangeInclusive<f64> = 0.5..=8.0;

#[derive(Clone, Debug, PartialEq)]
pub struct ImageRequest {
    address: String,
    size: u32,
    density: f64,
}

impl ImageRequest {
    pub fn parse(uri: &str) -> Result<Self, ImageError> {
        let parsed = Url::parse(uri).map_err(|_| ImageError::Malformed)?;
        let mut address = None;
        let mut size = None;
        let mut density = None;
        for (name, value) in parsed.query_pairs() {
            match name.as_ref() {
                "address" => address = Some(value.into_owned()),
                "size" => size = value.parse::<u32>().ok(),
                "density" => density = value.parse::<f64>().ok(),
                _ => {}
            }
        }
        Ok(Self {
            address: address
                .filter(|address| !address.is_empty())
                .ok_or(ImageError::Malformed)?,
            size: size
                .filter(|size| (1..=LARGEST_SIZE).contains(size))
                .ok_or(ImageError::Malformed)?,
            density: density
                .filter(|density| DENSITIES.contains(density))
                .ok_or(ImageError::Malformed)?,
        })
    }

    pub(crate) fn address(&self) -> &str {
        &self.address
    }

    pub(crate) fn pixels(&self) -> u32 {
        (f64::from(self.size) * self.density).ceil() as u32
    }
}
