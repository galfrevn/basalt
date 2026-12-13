use super::instructions::WireInstructions;
use super::lenient::Lenient;

#[derive(serde::Deserialize)]
pub(crate) struct TrendResponse {
    #[serde(default)]
    pub data: Option<TrendData>,
}

#[derive(serde::Deserialize)]
pub(crate) struct TrendData {
    #[serde(default)]
    pub explore_sidebar: Option<TrendTimeline>,
    #[serde(default)]
    pub explore_page: Option<ExplorePage>,
}

#[derive(serde::Deserialize)]
pub(crate) struct ExplorePage {
    #[serde(default)]
    pub page_body: Option<ExplorePageBody>,
}

#[derive(serde::Deserialize)]
pub(crate) struct ExplorePageBody {
    #[serde(default)]
    pub initial_timeline: Option<ExploreInitialTimeline>,
}

#[derive(serde::Deserialize)]
pub(crate) struct ExploreInitialTimeline {
    #[serde(default)]
    pub timeline: Option<TrendTimeline>,
}

#[derive(serde::Deserialize)]
pub(crate) struct TrendTimeline {
    #[serde(default)]
    pub timeline: Option<WireInstructions<WireTrendEntry>>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireTrendEntry {
    pub content: WireTrendEntryContent,
}

#[derive(serde::Deserialize)]
#[serde(tag = "__typename")]
pub(crate) enum WireTrendEntryContent {
    #[serde(rename = "TimelineTimelineItem")]
    Item { content: Lenient<WireTrendItem> },
    #[serde(rename = "TimelineTimelineModule")]
    Module {
        #[serde(default)]
        items: Vec<Lenient<WireTrendModuleItem>>,
    },
    #[serde(other)]
    Unknown,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireTrendModuleItem {
    pub item: WireTrendModuleItemBody,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireTrendModuleItemBody {
    pub content: Lenient<WireTrendItem>,
}

#[derive(serde::Deserialize)]
#[serde(tag = "__typename")]
pub(crate) enum WireTrendItem {
    #[serde(rename = "TimelineTrend")]
    Trend(WireTrend),
    #[serde(other)]
    Unknown,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireTrend {
    pub name: String,
    #[serde(default)]
    pub trend_metadata: Option<WireTrendMetadata>,
    #[serde(default)]
    pub url: Option<WireTrendAddress>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireTrendMetadata {
    #[serde(default)]
    pub domain_context: Option<String>,
    #[serde(default)]
    pub meta_description: Option<String>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireTrendAddress {
    pub url: String,
}
