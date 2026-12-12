use std::collections::VecDeque;

use basalt_model::{Action, ActionKind, Notice, PostIdentifier};

struct Pending {
    token: u64,
    action: Action,
    is_running: bool,
}

#[derive(Debug, PartialEq, Eq)]
pub enum Step {
    Run { token: u64, action: Action },
    Busy,
    Idle,
}

#[derive(Default)]
pub struct Ledger {
    queue: VecDeque<Pending>,
    issued: u64,
    notice: Option<Notice>,
}

impl Ledger {
    pub fn begin(&mut self, action: Action) -> bool {
        if self.is_pending(action.identifier()) {
            return false;
        }
        self.issued += 1;
        self.queue.push_back(Pending {
            token: self.issued,
            action,
            is_running: false,
        });
        true
    }

    pub fn step(&mut self) -> Step {
        match self.queue.front_mut() {
            None => Step::Idle,
            Some(pending) if pending.is_running => Step::Busy,
            Some(pending) => {
                pending.is_running = true;
                Step::Run {
                    token: pending.token,
                    action: pending.action.clone(),
                }
            }
        }
    }

    pub fn running(&self, kind: ActionKind, identifier: &PostIdentifier) -> Option<u64> {
        self.queue
            .iter()
            .find(|pending| {
                pending.is_running
                    && pending.action.kind() == kind
                    && pending.action.identifier() == identifier
            })
            .map(|pending| pending.token)
    }

    pub fn settle(&mut self, token: u64) -> Option<Action> {
        let position = self
            .queue
            .iter()
            .position(|pending| pending.token == token)?;
        self.queue.remove(position).map(|pending| pending.action)
    }

    pub fn actions(&self) -> impl Iterator<Item = &Action> {
        self.queue.iter().map(|pending| &pending.action)
    }

    pub fn identifiers(&self) -> Vec<PostIdentifier> {
        self.actions()
            .map(|action| action.identifier().clone())
            .collect()
    }

    pub fn is_idle(&self) -> bool {
        self.queue.is_empty()
    }

    pub fn report(&mut self, kind: ActionKind) {
        let identifier = self
            .notice
            .as_ref()
            .map_or(1, |notice| notice.identifier.wrapping_add(1));
        self.notice = Some(Notice {
            identifier,
            text: String::from(failure(kind)),
        });
    }

    pub fn notice(&self) -> Option<&Notice> {
        self.notice.as_ref()
    }

    fn is_pending(&self, identifier: &PostIdentifier) -> bool {
        self.actions()
            .any(|action| action.identifier() == identifier)
    }
}

fn failure(kind: ActionKind) -> &'static str {
    match kind {
        ActionKind::Like => "Could not like this post",
        ActionKind::Unlike => "Could not remove the like",
        ActionKind::Repost => "Could not repost this post",
        ActionKind::UndoRepost => "Could not undo the repost",
        ActionKind::Bookmark => "Could not bookmark this post",
        ActionKind::RemoveBookmark => "Could not remove the bookmark",
        ActionKind::Reply => "Could not send the reply",
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn like(identifier: &str) -> Action {
        Action::Like {
            identifier: PostIdentifier(String::from(identifier)),
        }
    }

    #[test]
    fn a_second_gesture_on_a_pending_post_is_ignored() {
        let mut ledger = Ledger::default();
        assert!(ledger.begin(like("1")));
        assert!(!ledger.begin(Action::Bookmark {
            identifier: PostIdentifier(String::from("1")),
        }));
        assert!(ledger.begin(like("2")));
        assert_eq!(ledger.identifiers().len(), 2);
    }

    #[test]
    fn actions_run_one_at_a_time_in_the_order_they_were_asked() {
        let mut ledger = Ledger::default();
        ledger.begin(like("1"));
        ledger.begin(like("2"));
        assert_eq!(
            ledger.step(),
            Step::Run {
                token: 1,
                action: like("1")
            }
        );
        assert_eq!(ledger.step(), Step::Busy);
        assert_eq!(ledger.settle(1), Some(like("1")));
        assert_eq!(
            ledger.step(),
            Step::Run {
                token: 2,
                action: like("2")
            }
        );
        ledger.settle(2);
        assert_eq!(ledger.step(), Step::Idle);
    }

    #[test]
    fn only_the_running_action_answers_a_confirmation() {
        let mut ledger = Ledger::default();
        ledger.begin(like("1"));
        ledger.begin(like("2"));
        ledger.step();
        let first = PostIdentifier(String::from("1"));
        let second = PostIdentifier(String::from("2"));
        assert_eq!(ledger.running(ActionKind::Like, &first), Some(1));
        assert_eq!(ledger.running(ActionKind::Unlike, &first), None);
        assert_eq!(ledger.running(ActionKind::Like, &second), None);
    }

    #[test]
    fn a_settled_token_settles_nothing_the_second_time() {
        let mut ledger = Ledger::default();
        ledger.begin(like("1"));
        assert!(ledger.settle(1).is_some());
        assert!(ledger.settle(1).is_none());
        assert!(ledger.is_idle());
    }

    #[test]
    fn every_failure_is_a_new_notice_that_names_the_action_without_the_post() {
        let mut ledger = Ledger::default();
        ledger.report(ActionKind::Like);
        let first = ledger.notice().cloned().expect("a notice");
        ledger.report(ActionKind::Like);
        let second = ledger.notice().cloned().expect("a notice");
        assert_eq!(first.text, "Could not like this post");
        assert_eq!(first.text, second.text);
        assert_ne!(first.identifier, second.identifier);
    }
}
