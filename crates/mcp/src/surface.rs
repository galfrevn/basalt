use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize, Serialize)]
#[serde(try_from = "String", into = "&'static str")]
pub enum Surface {
    HomeForYou,
    HomeFollowing,
    Bookmarks,
    Notifications,
}

impl Surface {
    pub const ALL: [Self; 4] = [
        Self::HomeForYou,
        Self::HomeFollowing,
        Self::Bookmarks,
        Self::Notifications,
    ];

    pub fn name(self) -> &'static str {
        match self {
            Self::HomeForYou => "home-for-you",
            Self::HomeFollowing => "home-following",
            Self::Bookmarks => "bookmarks",
            Self::Notifications => "notifications",
        }
    }
}

impl From<Surface> for &'static str {
    fn from(surface: Surface) -> Self {
        surface.name()
    }
}

impl TryFrom<String> for Surface {
    type Error = String;

    fn try_from(name: String) -> Result<Self, Self::Error> {
        Self::ALL
            .into_iter()
            .find(|surface| surface.name() == name)
            .ok_or_else(|| {
                format!(
                    "unknown surface {name:?}, expected one of {}",
                    Self::ALL.map(Self::name).join(", ")
                )
            })
    }
}
