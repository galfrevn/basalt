use basalt_model::Poll;

use crate::date::format_instant;
use crate::wire::card::WireLegacyCard;

const POLL_CARDS: &str = "poll";
const MOST_CHOICES: usize = 4;

pub(crate) fn build_poll(card: &WireLegacyCard) -> Option<Poll> {
    if !card.name.starts_with(POLL_CARDS) {
        return None;
    }
    let mut labels = Vec::new();
    let mut votes = Vec::new();
    for choice in 1..=MOST_CHOICES {
        let Some(label) = card.text(&format!("choice{choice}_label")) else {
            break;
        };
        labels.push(String::from(label));
        votes.push(
            card.text(&format!("choice{choice}_count"))
                .and_then(|count| count.parse().ok())
                .unwrap_or(0),
        );
    }
    let chosen = card
        .text("selected_choice")
        .and_then(|choice| choice.parse::<usize>().ok())
        .and_then(|choice| choice.checked_sub(1));
    let mut poll = Poll::count(labels, votes, chosen)?;
    poll.is_final = card.flag("counts_are_final");
    poll.ends_at = card.text("end_datetime_utc").and_then(format_instant);
    Some(poll)
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    fn card(name: &str, bindings: serde_json::Value) -> WireLegacyCard {
        serde_json::from_value(json!({ "name": name, "binding_values": bindings })).expect("a card")
    }

    fn label(choice: u32, value: &str) -> serde_json::Value {
        json!({ "key": format!("choice{choice}_label"), "value": { "string_value": value } })
    }

    fn count(choice: u32, value: &str) -> serde_json::Value {
        json!({ "key": format!("choice{choice}_count"), "value": { "string_value": value } })
    }

    #[test]
    fn a_card_that_is_not_a_poll_holds_no_poll() {
        assert_eq!(build_poll(&card("summary", json!([label(1, "Tea")]))), None);
    }

    #[test]
    fn a_poll_reads_every_choice_in_the_order_the_card_lists_them() {
        let poll = build_poll(&card(
            "poll3choice_text_only",
            json!([
                label(1, "Tea"),
                count(1, "3"),
                label(2, "Coffee"),
                count(2, "1"),
                label(3, "Water"),
                count(3, "0")
            ]),
        ))
        .expect("a poll");
        assert_eq!(
            poll.choices
                .iter()
                .map(|choice| choice.label.as_str())
                .collect::<Vec<_>>(),
            vec!["Tea", "Coffee", "Water"]
        );
        assert_eq!(poll.votes, 4);
    }

    #[test]
    fn a_poll_that_is_still_open_has_no_final_counts() {
        let poll = build_poll(&card(
            "poll2choice_text_only",
            json!([label(1, "Tea"), label(2, "Coffee")]),
        ))
        .expect("a poll");
        assert!(!poll.is_final);
        assert_eq!(poll.ends_at, None);
    }

    #[test]
    fn a_closed_poll_keeps_the_moment_it_ended() {
        let poll = build_poll(&card(
            "poll2choice_text_only",
            json!([
                label(1, "Tea"),
                label(2, "Coffee"),
                { "key": "counts_are_final", "value": { "boolean_value": true } },
                { "key": "end_datetime_utc", "value": { "string_value": "2025-12-11T18:00:00Z" } }
            ]),
        ))
        .expect("a poll");
        assert!(poll.is_final);
        assert_eq!(poll.ends_at.as_deref(), Some("2025-12-11T18:00:00Z"));
    }

    #[test]
    fn the_choice_the_reader_voted_for_is_read_from_its_position() {
        let poll = build_poll(&card(
            "poll2choice_text_only",
            json!([
                label(1, "Tea"),
                label(2, "Coffee"),
                { "key": "selected_choice", "value": { "string_value": "2" } }
            ]),
        ))
        .expect("a poll");
        assert!(poll.choices[1].is_chosen);
        assert!(!poll.choices[0].is_chosen);
    }
}
