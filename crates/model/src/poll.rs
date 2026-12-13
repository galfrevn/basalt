use serde::{Deserialize, Serialize};
use ts_rs::TS;

const WHOLE: u32 = 100;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct PollChoice {
    pub label: String,
    pub votes: u32,
    pub share: u32,
    pub is_leading: bool,
    pub is_chosen: bool,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Poll {
    pub choices: Vec<PollChoice>,
    pub votes: u32,
    pub is_final: bool,
    pub ends_at: Option<String>,
}

impl Poll {
    pub fn count(labels: Vec<String>, votes: Vec<u32>, chosen: Option<usize>) -> Option<Self> {
        if labels.is_empty() {
            return None;
        }
        let total: u32 = votes.iter().sum();
        let most = votes.iter().copied().max().unwrap_or(0);
        let choices = labels
            .into_iter()
            .enumerate()
            .map(|(position, label)| {
                let own = votes.get(position).copied().unwrap_or(0);
                PollChoice {
                    label,
                    votes: own,
                    share: share(own, total),
                    is_leading: total > 0 && own == most,
                    is_chosen: chosen == Some(position),
                }
            })
            .collect();
        Some(Self {
            choices,
            votes: total,
            is_final: false,
            ends_at: None,
        })
    }
}

fn share(votes: u32, total: u32) -> u32 {
    if total == 0 {
        return 0;
    }
    (u64::from(votes) * u64::from(WHOLE) + u64::from(total) / 2)
        .checked_div(u64::from(total))
        .and_then(|share| u32::try_from(share).ok())
        .unwrap_or(0)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn labels() -> Vec<String> {
        ["Fix the slow path", "Add the feature", "Both, badly"]
            .into_iter()
            .map(String::from)
            .collect()
    }

    #[test]
    fn a_share_is_the_rounded_percentage_of_every_vote_cast() {
        let poll = Poll::count(labels(), vec![698, 325, 181], None).expect("a poll");
        assert_eq!(poll.votes, 1204);
        assert_eq!(
            poll.choices
                .iter()
                .map(|choice| choice.share)
                .collect::<Vec<_>>(),
            vec![58, 27, 15]
        );
    }

    #[test]
    fn the_choice_with_the_most_votes_leads() {
        let poll = Poll::count(labels(), vec![698, 325, 181], None).expect("a poll");
        assert_eq!(
            poll.choices
                .iter()
                .map(|choice| choice.is_leading)
                .collect::<Vec<_>>(),
            vec![true, false, false]
        );
    }

    #[test]
    fn a_poll_nobody_voted_in_leads_nowhere_and_shows_no_share() {
        let poll = Poll::count(labels(), vec![0, 0, 0], None).expect("a poll");
        assert!(poll.choices.iter().all(|choice| choice.share == 0));
        assert!(poll.choices.iter().all(|choice| !choice.is_leading));
    }

    #[test]
    fn the_choice_the_reader_voted_for_is_marked() {
        let poll = Poll::count(labels(), vec![1, 2, 3], Some(1)).expect("a poll");
        assert_eq!(
            poll.choices
                .iter()
                .map(|choice| choice.is_chosen)
                .collect::<Vec<_>>(),
            vec![false, true, false]
        );
    }

    #[test]
    fn a_choice_without_a_count_of_its_own_has_no_votes() {
        let poll = Poll::count(labels(), vec![4], None).expect("a poll");
        assert_eq!(poll.choices[2].votes, 0);
        assert_eq!(poll.choices[0].share, 100);
    }

    #[test]
    fn a_card_without_choices_is_not_a_poll() {
        assert_eq!(Poll::count(Vec::new(), Vec::new(), None), None);
    }
}
