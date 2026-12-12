use std::fs;
use std::path::Path;

use basalt_contract::Contract;
use basalt_model::{Capture, Preview, PreviewImage, Site};

mod support;
use support::post_entry;

const ADDRESS: &str = "https://api.x.com/graphql/hash/HomeTimeline";

fn capture() -> Capture {
    let path = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../fixtures/timeline/cards.json");
    let body = fs::read_to_string(path).expect("the cards fixture exists");
    Contract
        .read(ADDRESS, &body)
        .expect("the page parses")
        .expect("the page is a timeline page")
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
