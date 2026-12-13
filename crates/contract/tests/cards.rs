use std::fs;
use std::path::Path;

use basalt_contract::Contract;
use basalt_model::{AuthorIdentifier, Capture, Fragment, Portrait, Preview, PreviewImage, Site};

mod support;
use support::post_entry;

const ADDRESS: &str = "https://api.x.com/graphql/hash/HomeTimeline";
const CARDS: &str = "timeline/cards.json";

fn body(fixture: &str) -> String {
    let path = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../../fixtures")
        .join(fixture);
    fs::read_to_string(path).expect("the fixture exists")
}

fn capture() -> Capture {
    Contract
        .read(ADDRESS, &body(CARDS))
        .expect("the page parses")
        .expect("the page is read")
}

fn portrait(fixture: &str, handle: &str) -> Portrait {
    Contract
        .portraits(&body(fixture))
        .into_iter()
        .find(|portrait| portrait.handle == handle)
        .unwrap_or_else(|| panic!("{handle} has a portrait"))
}

fn preview_at(capture: &Capture, position: usize) -> Option<&Preview> {
    post_entry(&capture.page.entries[position])
        .post
        .preview
        .as_ref()
}

#[test]
fn a_large_card_shows_its_photo_wide_enough_for_the_column() {
    assert_eq!(
        preview_at(&capture(), 0),
        Some(&Preview {
            target: String::from("https://essays.example.org/quiet-craft"),
            domain: String::from("essays.example.org"),
            title: String::from("The quiet craft of small tools"),
            description: Some(String::from(
                "Why the best software waits for you, and how to build it."
            )),
            image: Some(PreviewImage::Large {
                address: String::from(
                    "https://media.example.com/card_img/large-summary?format=jpg&name=1200x628"
                ),
            }),
        })
    );
}

#[test]
fn a_summary_card_shows_a_square_thumbnail_and_its_vanity_domain() {
    assert_eq!(
        preview_at(&capture(), 1),
        Some(&Preview {
            target: String::from("https://www.birds.example.net/winter"),
            domain: String::from("birds.example.net"),
            title: String::from("Field guide to winter birds"),
            description: Some(String::from(
                "Forty species you can spot from a kitchen window."
            )),
            image: Some(PreviewImage::Thumbnail {
                address: String::from(
                    "https://media.example.com/card_img/summary-thumbnail?format=jpg&name=280x280"
                ),
            }),
        })
    );
}

#[test]
fn a_player_card_is_a_plain_link_preview_without_an_image() {
    let capture = capture();
    let preview = preview_at(&capture, 2).expect("the player card has a preview");
    assert_eq!(preview.title, "A walk through the old town");
    assert_eq!(preview.domain, "video.example.com");
    assert_eq!(preview.image, None);
}

#[test]
fn a_card_without_a_title_has_no_preview() {
    assert_eq!(preview_at(&capture(), 3), None);
}

#[test]
fn a_poll_card_becomes_the_choices_with_their_share_of_every_vote() {
    let capture = capture();
    let poll = post_entry(&capture.page.entries[3])
        .post
        .poll
        .as_ref()
        .expect("the poll card has a poll");
    assert_eq!(
        poll.choices
            .iter()
            .map(|choice| (choice.label.as_str(), choice.votes, choice.share))
            .collect::<Vec<_>>(),
        vec![("Tea", 698, 58), ("Coffee", 506, 42)]
    );
    assert_eq!(poll.votes, 1204);
    assert!(poll.choices[0].is_leading);
    assert!(poll.choices[1].is_chosen);
    assert!(poll.is_final);
    assert_eq!(poll.ends_at.as_deref(), Some("2025-12-11T18:00:00Z"));
}

#[test]
fn a_link_card_is_not_a_poll() {
    assert_eq!(post_entry(&capture().page.entries[0]).post.poll, None);
}

#[test]
fn an_author_card_carries_the_bio_counts_location_and_whether_they_follow_you() {
    assert_eq!(
        portrait(CARDS, "adaquill"),
        Portrait {
            identifier: AuthorIdentifier(String::from("4100000001")),
            name: String::from("Ada Quill"),
            handle: String::from("adaquill"),
            avatar: Some(String::from(
                "https://media.example.com/profile/adaquill_200x200.jpg"
            )),
            banner: None,
            is_verified: true,
            bio: vec![
                Fragment::Text {
                    text: String::from("Field notes on slow software. Essays at ")
                },
                Fragment::Link {
                    label: String::from("notes.example.org"),
                    target: String::from("https://notes.example.org"),
                },
                Fragment::Text {
                    text: String::from(" and walks with ")
                },
                Fragment::Mention {
                    handle: String::from("marlowe"),
                    target: String::from("https://x.com/marlowe"),
                },
            ],
            location: Some(String::from("Lisbon, Portugal")),
            followers: Some(18400),
            following: Some(210),
            is_following_reader: Some(true),
        }
    );
}

#[test]
fn an_author_without_a_bio_or_a_location_leaves_both_empty() {
    let marlowe = portrait(CARDS, "marlowe");
    assert_eq!(marlowe.bio, Vec::new());
    assert_eq!(marlowe.location, None);
    assert_eq!(marlowe.followers, Some(1200));
    assert_eq!(marlowe.is_following_reader, Some(false));
}

#[test]
fn people_named_in_notifications_get_author_cards_too() {
    for handle in ["reader1", "reader9", "adaquill", "irisfenwick"] {
        assert_eq!(portrait("notifications/all.json", handle).handle, handle);
    }
}

#[test]
fn a_body_that_is_not_json_names_nobody() {
    assert_eq!(Contract.portraits("not json"), Vec::new());
}
