use serde::Deserialize;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize)]
#[serde(try_from = "u64")]
pub struct Limit(usize);

impl Limit {
    pub const SMALLEST: u16 = 1;
    pub const LARGEST: u16 = 100;
    pub const USUAL: u16 = 20;

    pub fn count(self) -> usize {
        self.0
    }
}

impl Default for Limit {
    fn default() -> Self {
        Self(usize::from(Self::USUAL))
    }
}

impl TryFrom<u64> for Limit {
    type Error = String;

    fn try_from(count: u64) -> Result<Self, Self::Error> {
        if (u64::from(Self::SMALLEST)..=u64::from(Self::LARGEST)).contains(&count) {
            Ok(Self(count as usize))
        } else {
            Err(format!(
                "limit must be between {} and {}",
                Self::SMALLEST,
                Self::LARGEST
            ))
        }
    }
}
