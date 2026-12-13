use basalt_model::Trend;
use url::Url;

use crate::error::ContractError;
use crate::wire::trend::{TrendResponse, WireTrend, WireTrendEntryContent, WireTrendItem};

pub fn read_trends(body: &str) -> Result<Vec<Trend>, ContractError> {
    let response: TrendResponse = serde_json::from_str(body)?;
    let Some(data) = response.data else {
        return Ok(Vec::new());
    };
    let timeline = data
        .explore_sidebar
        .or_else(|| {
            data.explore_page
                .and_then(|page| page.page_body)
                .and_then(|body| body.initial_timeline)
                .and_then(|initial| initial.timeline)
        })
        .and_then(|timeline| timeline.timeline);
    let Some(timeline) = timeline else {
        return Ok(Vec::new());
    };
    Ok(timeline
        .into_entries()
        .flat_map(|entry| match entry.content {
            WireTrendEntryContent::Item { content } => vec![content.0],
            WireTrendEntryContent::Module { items } => items
                .into_iter()
                .filter_map(|item| item.0)
                .map(|item| item.item.content.0)
                .collect(),
            WireTrendEntryContent::Unknown => Vec::new(),
        })
        .filter_map(|item| match item {
            Some(WireTrendItem::Trend(trend)) => Some(build_trend(trend)),
            Some(WireTrendItem::Unknown) | None => None,
        })
        .collect())
}

fn build_trend(trend: WireTrend) -> Trend {
    let query = trend
        .url
        .as_ref()
        .and_then(|address| query_of(&address.url))
        .unwrap_or_else(|| trend.name.clone());
    let metadata = trend.trend_metadata;
    Trend {
        context: metadata
            .as_ref()
            .and_then(|metadata| metadata.domain_context.clone())
            .filter(|context| !context.trim().is_empty()),
        post_count: metadata
            .and_then(|metadata| metadata.meta_description)
            .filter(|count| !count.trim().is_empty()),
        name: trend.name,
        query,
    }
}

fn query_of(address: &str) -> Option<String> {
    Url::parse(address)
        .ok()?
        .query_pairs()
        .find(|(parameter, _)| parameter == "query")
        .map(|(_, value)| value.into_owned())
        .filter(|query| !query.is_empty())
}
