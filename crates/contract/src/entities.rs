use crate::wire::entities::{WireHashtag, WireMention, WireUrl};

#[derive(Default)]
pub(crate) struct Entities<'a> {
    pub links: &'a [WireUrl],
    pub mentions: &'a [WireMention],
    pub tags: &'a [WireHashtag],
    pub hidden: Vec<[u32; 2]>,
}
