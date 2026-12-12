use std::fs;

mod support;
use std::path::{Path, PathBuf};
use support::post_entry;

use basalt_contract::lists::{read_list, read_list_timeline, read_lists};
use basalt_model::{Cursor, List, ListSectionKind, ListsOverview, Owner};

const FOLDER_VARIABLE: &str = "BASALT_RECORDED";

fn fixture(name: &str) -> String {
    let path = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../../fixtures/lists")
        .join(format!("{name}.json"));
    fs::read_to_string(path).expect("the fixture exists")
}

fn overview() -> ListsOverview {
    read_lists(&fixture("overview")).expect("the overview parses")
}

fn header() -> List {
    read_list(&fixture("header"))
        .expect("the header parses")
        .expect("the header holds a list")
}

#[test]
fn the_overview_keeps_every_section_in_order_with_its_kind_and_title() {
    let sections = overview()
        .sections
        .into_iter()
        .map(|section| (section.kind, section.title, section.lists.len()))
        .collect::<Vec<_>>();
    assert_eq!(
        sections,
        [
            (
                ListSectionKind::Suggested,
                Some(String::from("Discover new Lists")),
                2
            ),
            (ListSectionKind::Yours, Some(String::from("Your Lists")), 1),
            (ListSectionKind::Yours, Some(String::from("Your Lists")), 0),
        ]
    );
}

#[test]
fn a_suggested_list_carries_its_summaries_faces_banner_and_owner() {
    let overview = overview();
    let list = &overview.sections[0].lists[0];
    assert_eq!(list.identifier.0, "1960000000000000001");
    assert_eq!(list.name, "Field notes");
    assert_eq!(list.description, None);
    assert_eq!(
        list.banner.as_deref(),
        Some("https://media.example.com/banners/default-0001.jpg")
    );
    assert_eq!(list.members, None);
    assert_eq!(list.followers, None);
    assert_eq!(list.member_summary.as_deref(), Some("45 members"));
    assert_eq!(
        list.follower_summary.as_deref(),
        Some("1.1K followers including @bramhollow")
    );
    assert_eq!(list.member_avatars.len(), 3);
    assert_eq!(
        list.owner,
        Some(Owner {
            name: String::from("Ada Quill"),
            handle: String::from("adaquill"),
            avatar: Some(String::from(
                "https://media.example.com/profile/adaquill_bigger.jpg"
            )),
        })
    );
    assert!(!list.is_private);
}

#[test]
fn a_list_marked_private_is_private() {
    let overview = overview();
    let list = &overview.sections[1].lists[0];
    assert_eq!(list.name, "Close friends");
    assert!(list.is_private);
}

#[test]
fn a_list_without_an_identifier_is_skipped() {
    assert!(
        overview().sections[0]
            .lists
            .iter()
            .all(|list| list.name != "No identifier")
    );
}

#[test]
fn a_response_without_lists_is_an_empty_overview() {
    let overview = read_lists(r#"{"data":{}}"#).expect("the response parses");
    assert!(overview.sections.is_empty());
}

#[test]
fn a_list_header_carries_exact_counts_description_and_owner() {
    let list = header();
    assert_eq!(list.identifier.0, "1960000000000000004");
    assert_eq!(list.name, "Slow writers");
    assert_eq!(
        list.description.as_deref(),
        Some("Writers who publish slowly")
    );
    assert_eq!(list.members, Some(52));
    assert_eq!(list.followers, Some(1234));
    assert_eq!(list.member_summary, None);
    assert!(list.member_avatars.is_empty());
    assert_eq!(
        list.owner.as_ref().map(|owner| owner.handle.as_str()),
        Some("adaquill")
    );
    assert!(!list.is_private);
}

#[test]
fn a_custom_banner_wins_over_the_default_one() {
    assert_eq!(
        header().banner.as_deref(),
        Some("https://media.example.com/banners/custom-0004.jpg")
    );
}

#[test]
fn a_layout_response_without_the_list_identifier_yields_no_list() {
    assert_eq!(
        read_list(&fixture("layout")).expect("the layout parses"),
        None
    );
}

#[test]
fn a_title_response_without_a_name_yields_no_list() {
    assert_eq!(
        read_list(&fixture("title")).expect("the title parses"),
        None
    );
}

#[test]
fn a_list_timeline_yields_its_posts_and_flattens_conversations() {
    let page = read_list_timeline(&fixture("timeline")).expect("the timeline parses");
    let identifiers = page
        .entries
        .iter()
        .map(|entry| post_entry(entry).post.identifier.0.as_str())
        .collect::<Vec<_>>();
    assert_eq!(
        identifiers,
        [
            "1950000000000000401",
            "1950000000000000402",
            "1950000000000000403"
        ]
    );
    assert_eq!(page.top, Some(Cursor(String::from("DAABListTop0001"))));
    assert_eq!(
        page.bottom,
        Some(Cursor(String::from("DAABListBottom0001")))
    );
}

#[test]
fn a_list_timeline_response_without_a_timeline_is_an_empty_page() {
    let page = read_list_timeline(&fixture("header")).expect("the response parses");
    assert!(page.entries.is_empty());
}

fn recorded(operation: &str) -> Vec<(String, String)> {
    let Some(folder) = std::env::var_os(FOLDER_VARIABLE).map(PathBuf::from) else {
        return Vec::new();
    };
    let mut responses = fs::read_dir(folder.join(operation))
        .expect("the operation folder is readable")
        .map(|item| item.expect("a folder item").path())
        .filter(|path| {
            path.extension()
                .is_some_and(|extension| extension == "json")
        })
        .collect::<Vec<_>>();
    responses.sort();
    responses
        .into_iter()
        .map(|path| {
            let body = fs::read_to_string(&path).expect("the response is readable");
            (path.display().to_string(), body)
        })
        .collect()
}

#[test]
#[ignore = "set BASALT_RECORDED to the recorded folder and run with --ignored"]
fn every_recorded_lists_response_is_readable() {
    let mut sections = 0;
    let mut overview_lists = 0;
    for (response, body) in recorded("listsManagementQuery") {
        let overview = read_lists(&body).expect("the overview parses");
        assert!(!overview.sections.is_empty(), "no sections in {response}");
        sections += overview.sections.len();
        overview_lists += overview
            .sections
            .iter()
            .map(|section| section.lists.len())
            .sum::<usize>();
    }
    let mut headers = 0;
    for (response, body) in recorded("ListByIdQuery") {
        let list = read_list(&body)
            .expect("the header parses")
            .unwrap_or_else(|| panic!("no list in {response}"));
        assert!(list.owner.is_some(), "no owner in {response}");
        headers += 1;
    }
    let mut partial = 0;
    for operation in ["ListIdLayoutQuery", "ListIdTitleQuery"] {
        for (_, body) in recorded(operation) {
            read_list(&body).expect("the partial header parses");
            partial += 1;
        }
    }
    let mut pages = 0;
    let mut posts = 0;
    for (response, body) in recorded("ListTimeline") {
        let page = read_list_timeline(&body).expect("the timeline parses");
        assert!(!page.entries.is_empty(), "no posts in {response}");
        assert!(page.bottom.is_some(), "no bottom cursor in {response}");
        pages += 1;
        posts += page.entries.len();
    }
    println!(
        "sections: {sections}, overview lists: {overview_lists}, headers: {headers}, \
         partial headers: {partial}, timeline pages: {pages}, posts: {posts}"
    );
}
