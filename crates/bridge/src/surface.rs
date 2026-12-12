use std::str::FromStr;

#[derive(Clone, Copy, Debug, PartialEq, Eq, serde::Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum Surface {
    HomeForYou,
    HomeFollowing,
    Bookmarks,
    Notifications,
}

impl FromStr for Surface {
    type Err = ();

    fn from_str(name: &str) -> Result<Self, Self::Err> {
        match name {
            "home-for-you" => Ok(Self::HomeForYou),
            "home-following" => Ok(Self::HomeFollowing),
            "bookmarks" => Ok(Self::Bookmarks),
            "notifications" => Ok(Self::Notifications),
            _ => Err(()),
        }
    }
}
