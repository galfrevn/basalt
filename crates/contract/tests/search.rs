use std::fs;
use std::path::{Path, PathBuf};

use basalt_contract::explore::read_trends;
use basalt_contract::search::{read_search_people, read_search_posts};
use basalt_model::{Cursor, Fragment, Page, People, Person, Trend};

mod support;
use support::post_entry;

fn fixture(folder: &str, name: &str) -> String {
    let path = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../../fixtures")
        .join(folder)
        .join(format!("{name}.json"));
    fs::read_to_string(path).expect("the fixture exists")
}

fn posts(name: &str) -> Page {
    read_search_posts(&fixture("search", name)).expect("the search page parses")
}

fn people() -> People {
    read_search_people(&fixture("search", "people")).expect("the people page parses")
}

fn person<'a>(people: &'a People, handle: &str) -> &'a Person {
    people
        .people
        .iter()
        .find(|person| person.handle == handle)
        .unwrap_or_else(|| panic!("{handle} is among the people"))
}

fn identifiers(page: &Page) -> Vec<&str> {
    page.entries
        .iter()
        .map(|entry| entry.identifier().0.as_str())
        .collect()
}

fn cursor(value: &str) -> Option<Cursor> {
    Some(Cursor(String::from(value)))
}

fn plain(text: &str) -> Fragment {
    Fragment::Text {
        text: String::from(text),
    }
}

#[test]
fn top_results_keep_every_post_in_order_and_skip_the_relevance_prompt() {
    assert_eq!(
        identifiers(&posts("top")),
        vec![
            "promoted-tweet-2100000000000000001-7f3a9c1e5b",
            "tweet-2100000000000000002",
            "tweet-2100000000000000003",
        ]
    );
}

#[test]
fn a_promoted_result_with_limited_visibility_is_marked_promoted() {
    let page = posts("top");
    let promoted = post_entry(&page.entries[0]);
    assert!(promoted.is_promoted);
    assert_eq!(promoted.post.identifier.0, "2100000000000000001");
    assert!(!post_entry(&page.entries[2]).is_promoted);
}

#[test]
fn results_read_reposts_and_media_like_the_timeline() {
    let page = posts("top");
    assert!(post_entry(&page.entries[1]).reposted_by.is_some());
    assert_eq!(post_entry(&page.entries[2]).post.media.len(), 1);
}

#[test]
fn cursors_among_the_first_entries_are_read() {
    let page = posts("top");
    assert_eq!(page.top, cursor("DAACCgACSearchTop0001"));
    assert_eq!(page.bottom, cursor("DAACCgACSearchBottom0001"));
    assert_eq!(page.requested, None);
}

#[test]
fn a_next_page_reads_its_cursors_from_replace_instructions() {
    let page = posts("more");
    assert_eq!(identifiers(&page), vec!["tweet-2100000000000000004"]);
    assert!(post_entry(&page.entries[0]).post.quote.is_some());
    assert_eq!(page.top, cursor("DAACCgACSearchTop0002"));
    assert_eq!(page.bottom, cursor("DAACCgACSearchBottom0002"));
}

#[test]
fn media_results_unfold_the_grid_into_one_entry_per_post() {
    let page = posts("media");
    assert_eq!(
        identifiers(&page),
        vec![
            "search-grid-0-tweet-2100000000000000011",
            "search-grid-0-tweet-2100000000000000012",
        ]
    );
    assert_eq!(post_entry(&page.entries[0]).post.media.len(), 1);
    assert_eq!(post_entry(&page.entries[1]).post.media.len(), 4);
    assert_eq!(page.bottom, cursor("DAACCgACMediaBottom0001"));
}

#[test]
fn people_results_keep_every_available_person_in_order() {
    let handles: Vec<String> = people()
        .people
        .into_iter()
        .map(|person| person.handle)
        .collect();
    assert_eq!(handles, vec!["wrenatlas", "odofennel"]);
}

#[test]
fn a_person_keeps_name_avatar_verification_and_whether_the_reader_follows() {
    let people = people();
    let wren = person(&people, "wrenatlas");
    assert_eq!(wren.identifier.0, "4200000001");
    assert_eq!(wren.name, "Wren Atlas");
    assert_eq!(
        wren.avatar.as_deref(),
        Some("https://media.example.com/profile/wrenatlas_200x200.jpg")
    );
    assert!(wren.is_verified);
    assert!(wren.is_followed);
    assert_eq!(wren.followers, None);
    let odo = person(&people, "odofennel");
    assert!(!odo.is_verified);
    assert!(!odo.is_followed);
    assert_eq!(odo.followers, Some(5400));
}

#[test]
fn a_person_carries_the_address_of_their_profile_on_the_site() {
    assert_eq!(
        person(&people(), "wrenatlas").permalink,
        "https://x.com/wrenatlas"
    );
}

#[test]
fn a_bio_keeps_its_link_mention_and_tag_in_order() {
    assert_eq!(
        person(&people(), "wrenatlas").bio,
        vec![
            plain("Maps and tea at "),
            Fragment::Link {
                label: String::from("example.com/maps"),
                target: String::from("https://example.com/maps"),
            },
            plain(" with "),
            Fragment::Mention {
                handle: String::from("tidewell"),
                target: String::from("https://x.com/tidewell"),
            },
            plain(" "),
            Fragment::Tag {
                label: String::from("cartography"),
                target: String::from("https://x.com/hashtag/cartography"),
            },
        ]
    );
}

#[test]
fn a_bio_without_entities_is_decoded_text() {
    assert_eq!(
        person(&people(), "odofennel").bio,
        vec![plain("Quiet notes & long walks")]
    );
}

#[test]
fn people_results_carry_their_cursors() {
    let people = people();
    assert_eq!(people.top, cursor("DAACCgACPeopleTop0001"));
    assert_eq!(people.bottom, cursor("DAACCgACPeopleBottom0001"));
}

#[test]
fn a_people_response_has_no_posts_and_a_posts_response_has_no_people() {
    assert!(
        read_search_posts(&fixture("search", "people"))
            .expect("the people page parses as posts")
            .entries
            .is_empty()
    );
    assert!(
        read_search_people(&fixture("search", "top"))
            .expect("the top page parses as people")
            .people
            .is_empty()
    );
}

#[test]
fn another_response_yields_an_empty_page_and_broken_json_an_error() {
    assert_eq!(
        read_search_posts(&fixture("timeline", "home")).expect("a timeline parses"),
        Page::default()
    );
    assert!(read_search_posts("{").is_err());
    assert!(read_search_people("{").is_err());
}

fn trend(name: &str, context: Option<&str>, query: &str) -> Trend {
    Trend {
        name: String::from(name),
        context: context.map(String::from),
        post_count: None,
        query: String::from(query),
    }
}

fn counted(trend: Trend, post_count: &str) -> Trend {
    Trend {
        post_count: Some(String::from(post_count)),
        ..trend
    }
}

#[test]
fn the_sidebar_trends_come_out_of_their_module_in_order() {
    assert_eq!(
        read_trends(&fixture("explore", "sidebar")).expect("the sidebar parses"),
        vec![
            trend("#slowweb", Some("Trending in Example"), "#slowweb"),
            counted(
                trend(
                    "Paper Lanterns",
                    Some("Arts · Trending"),
                    "\"Paper Lanterns\""
                ),
                "6,104 posts"
            ),
            trend("$TEA", Some("Business · Trending"), "$TEA"),
        ]
    );
}

#[test]
fn the_explore_page_reads_its_trends_and_skips_people_and_cursors() {
    assert_eq!(
        read_trends(&fixture("explore", "page")).expect("the explore page parses"),
        vec![
            counted(
                trend("#slowweb", Some("Trending in Example"), "#slowweb"),
                "18.2K posts"
            ),
            trend(
                "Paper Lanterns",
                Some("Arts · Trending"),
                "\"Paper Lanterns\""
            ),
            trend("Morning Fog", None, "Morning Fog"),
        ]
    );
}

#[test]
fn a_trend_keeps_the_post_count_it_carries_and_drops_a_blank_one() {
    let trends = read_trends(&fixture("explore", "page")).expect("the explore page parses");
    assert_eq!(trends[0].post_count.as_deref(), Some("18.2K posts"));
    assert_eq!(trends[1].post_count, None);
    assert_eq!(trends[2].post_count, None);
}

#[test]
fn a_response_without_trends_yields_none() {
    assert!(
        read_trends(&fixture("timeline", "home"))
            .expect("a timeline parses")
            .is_empty()
    );
    assert!(read_trends("{").is_err());
}

const FOLDER_VARIABLE: &str = "BASALT_RECORDED";

fn recordings(operation: &str) -> Vec<(String, String)> {
    let Some(folder) = std::env::var_os(FOLDER_VARIABLE).map(PathBuf::from) else {
        return Vec::new();
    };
    let mut paths = fs::read_dir(folder.join(operation))
        .expect("the operation folder is readable")
        .map(|item| item.expect("a folder item").path())
        .filter(|path| {
            path.extension()
                .is_some_and(|extension| extension == "json")
        })
        .collect::<Vec<_>>();
    paths.sort();
    paths
        .into_iter()
        .map(|path| {
            let address = fs::read_to_string(path.with_extension("address"))
                .expect("the response has its address");
            let body = fs::read_to_string(&path).expect("the response is readable");
            (address, body)
        })
        .collect()
}

fn product_of(address: &str) -> String {
    let variables = url::Url::parse(address.trim())
        .expect("the address parses")
        .query_pairs()
        .find(|(parameter, _)| parameter == "variables")
        .map(|(_, value)| value.into_owned())
        .expect("the address has variables");
    let variables: serde_json::Map<String, serde_json::Value> =
        serde_json::from_str(&variables).expect("the variables parse");
    variables
        .get("product")
        .and_then(serde_json::Value::as_str)
        .map(String::from)
        .expect("the variables name a product")
}

#[derive(Debug, Default)]
struct Totals {
    responses: usize,
    posts: usize,
    promoted: usize,
    media: usize,
    people: usize,
    bios: usize,
    followed: usize,
    trend_responses: usize,
    trends: usize,
    trends_with_context: usize,
    trends_with_count: usize,
}

#[test]
#[ignore = "set BASALT_RECORDED to the folder of recorded operations and run with --ignored"]
fn every_recorded_search_and_trend_response_is_read() {
    let mut totals = Totals::default();
    for (address, body) in recordings("SearchByRawQuery") {
        if product_of(&address) == "People" {
            let people = read_search_people(&body).expect("the people response parses");
            assert!(
                !people.people.is_empty(),
                "a people response without people"
            );
            assert!(
                people.bottom.is_some(),
                "a people response without a bottom cursor"
            );
            for person in &people.people {
                assert!(!person.name.is_empty() && !person.handle.is_empty());
                totals.bios += usize::from(!person.bio.is_empty());
                totals.followed += usize::from(person.is_followed);
            }
            totals.people += people.people.len();
        } else {
            let page = read_search_posts(&body).expect("the search response parses");
            assert!(!page.entries.is_empty(), "a search response without posts");
            assert!(
                page.bottom.is_some(),
                "a search response without a bottom cursor"
            );
            for entry in &page.entries {
                let entry = post_entry(entry);
                assert!(!entry.post.author.handle.is_empty());
                totals.promoted += usize::from(entry.is_promoted);
                totals.media += entry.post.media.len();
            }
            totals.posts += page.entries.len();
        }
        totals.responses += 1;
    }
    for operation in ["exploreSidebarQuery", "explorePageQuery"] {
        for (_, body) in recordings(operation) {
            let trends = read_trends(&body).expect("the trend response parses");
            assert!(!trends.is_empty(), "a trend response without trends");
            for trend in &trends {
                assert!(!trend.name.is_empty() && !trend.query.is_empty());
                totals.trends_with_context += usize::from(trend.context.is_some());
                totals.trends_with_count += usize::from(trend.post_count.is_some());
            }
            totals.trends += trends.len();
            totals.trend_responses += 1;
        }
    }
    println!("{totals:?}");
}
