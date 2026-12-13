use basalt_model::{
    Action, ActionKind, Delivery, Notice, Outgoing, Post, PostEntry, PostIdentifier,
};

use super::wish::Wish;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Phase {
    Queued,
    Running,
    Kept,
    Unsent,
}

struct Tracked {
    token: u64,
    action: Action,
    phase: Phase,
    draft: Option<PostEntry>,
}

impl Tracked {
    fn is_unsettled(&self) -> bool {
        matches!(self.phase, Phase::Queued | Phase::Running)
    }

    fn wish(&self) -> Option<Wish> {
        Wish::of(self.action.kind())
    }

    fn touches(&self, identifier: &PostIdentifier, wish: Wish) -> bool {
        self.action.identifier() == identifier
            && self.wish().is_some_and(|own| own.facet == wish.facet)
    }
}

#[derive(Debug, PartialEq, Eq)]
pub enum Step {
    Run { token: u64, action: Action },
    Busy,
    Idle,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Begun {
    Queued,
    Withdrawn,
    Ignored,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Failure {
    Reverted(Action),
    Withdrawn,
    Unsent,
}

#[derive(Default)]
pub struct Ledger {
    tracked: Vec<Tracked>,
    issued: u64,
    notice: Option<Notice>,
}

impl Ledger {
    pub fn toggle(&mut self, action: Action) -> Begun {
        let Some(wish) = Wish::of(action.kind()) else {
            return Begun::Ignored;
        };
        let identifier = action.identifier().clone();
        let latest = self
            .tracked
            .iter()
            .rposition(|tracked| tracked.is_unsettled() && tracked.touches(&identifier, wish));
        match latest {
            Some(position) if self.tracked[position].action.kind() == action.kind() => {
                Begun::Ignored
            }
            Some(position) if self.tracked[position].phase == Phase::Queued => {
                self.tracked.remove(position);
                Begun::Withdrawn
            }
            Some(_) => {
                self.push(action, None);
                Begun::Queued
            }
            None => {
                self.tracked.retain(|tracked| {
                    tracked.is_unsettled() || !tracked.touches(&identifier, wish)
                });
                self.push(action, None);
                Begun::Queued
            }
        }
    }

    pub fn reply(&mut self, action: Action, draft: impl FnOnce(u64) -> PostEntry) -> Begun {
        let draft = draft(self.issued + 1);
        self.push(action, Some(draft));
        Begun::Queued
    }

    fn push(&mut self, action: Action, draft: Option<PostEntry>) {
        self.issued += 1;
        self.tracked.push(Tracked {
            token: self.issued,
            action,
            phase: Phase::Queued,
            draft,
        });
    }

    pub fn step(&mut self) -> Step {
        if self
            .tracked
            .iter()
            .any(|tracked| tracked.phase == Phase::Running)
        {
            return Step::Busy;
        }
        match self
            .tracked
            .iter_mut()
            .find(|tracked| tracked.phase == Phase::Queued)
        {
            None => Step::Idle,
            Some(tracked) => {
                tracked.phase = Phase::Running;
                Step::Run {
                    token: tracked.token,
                    action: tracked.action.clone(),
                }
            }
        }
    }

    pub fn running(&self, kind: ActionKind, identifier: &PostIdentifier) -> Option<u64> {
        self.tracked
            .iter()
            .find(|tracked| {
                tracked.phase == Phase::Running
                    && tracked.action.kind() == kind
                    && tracked.action.identifier() == identifier
            })
            .map(|tracked| tracked.token)
    }

    fn running_position(&self, token: u64) -> Option<usize> {
        self.tracked
            .iter()
            .position(|tracked| tracked.token == token && tracked.phase == Phase::Running)
    }

    pub fn succeed(&mut self, token: u64) -> bool {
        let Some(position) = self.running_position(token) else {
            return false;
        };
        let Some(wish) = self.tracked[position].wish() else {
            self.tracked.remove(position);
            return true;
        };
        let identifier = self.tracked[position].action.identifier().clone();
        self.tracked[position].phase = Phase::Kept;
        self.tracked.retain(|tracked| {
            tracked.token == token
                || tracked.phase != Phase::Kept
                || !tracked.touches(&identifier, wish)
        });
        true
    }

    pub fn fail(&mut self, token: u64) -> Option<Failure> {
        let position = self.running_position(token)?;
        let kind = self.tracked[position].action.kind();
        let Some(wish) = self.tracked[position].wish() else {
            self.tracked[position].phase = Phase::Unsent;
            self.report(kind);
            return Some(Failure::Unsent);
        };
        let failed = self.tracked.remove(position);
        let undo = self.tracked.iter().position(|tracked| {
            tracked.phase == Phase::Queued && tracked.touches(failed.action.identifier(), wish)
        });
        if let Some(undo) = undo {
            self.tracked.remove(undo);
            return Some(Failure::Withdrawn);
        }
        let action = failed.action.clone();
        self.tracked.push(Tracked {
            phase: Phase::Unsent,
            ..failed
        });
        self.report(kind);
        Some(Failure::Reverted(action))
    }

    pub fn requeue(&mut self, token: u64) -> bool {
        let Some(position) = self.running_position(token) else {
            return false;
        };
        self.tracked[position].phase = Phase::Queued;
        true
    }

    pub fn release(&mut self, token: u64) -> bool {
        let count = self.tracked.len();
        self.tracked
            .retain(|tracked| tracked.token != token || tracked.is_unsettled());
        self.tracked.len() != count
    }

    pub fn agree(&mut self, post: &Post) {
        self.tracked.retain(|tracked| {
            tracked.phase != Phase::Kept
                || tracked.action.identifier() != &post.identifier
                || !tracked.wish().is_some_and(|wish| wish.is_shown(post))
        });
    }

    pub fn effects(&self) -> impl Iterator<Item = &Action> {
        self.tracked
            .iter()
            .filter(|tracked| tracked.phase != Phase::Unsent)
            .map(|tracked| &tracked.action)
    }

    pub fn pending(&self) -> Vec<PostIdentifier> {
        let mut pending: Vec<PostIdentifier> = Vec::new();
        for tracked in self.tracked.iter().filter(|tracked| tracked.is_unsettled()) {
            if !pending.contains(tracked.action.identifier()) {
                pending.push(tracked.action.identifier().clone());
            }
        }
        pending
    }

    pub fn drafts(&self) -> impl Iterator<Item = &PostEntry> {
        self.tracked
            .iter()
            .filter(|tracked| tracked.phase != Phase::Kept)
            .filter_map(|tracked| tracked.draft.as_ref())
    }

    pub fn outgoing(&self, queued: Delivery) -> impl Iterator<Item = Outgoing> {
        self.tracked.iter().filter_map(move |tracked| {
            let delivery = match tracked.phase {
                Phase::Queued => queued,
                Phase::Running => Delivery::Sending,
                Phase::Unsent => Delivery::Failed,
                Phase::Kept => return None,
            };
            let kind = tracked.action.kind();
            match kind {
                ActionKind::Reply => Some(Outgoing::Reply {
                    entry: tracked.draft.as_ref()?.identifier.clone(),
                    delivery,
                }),
                kind => Some(Outgoing::Action {
                    post: tracked.action.identifier().clone(),
                    kind,
                    delivery,
                }),
            }
        })
    }

    pub fn is_idle(&self) -> bool {
        !self.tracked.iter().any(Tracked::is_unsettled)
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

    fn action(kind: ActionKind, identifier: &str) -> Action {
        let identifier = PostIdentifier(String::from(identifier));
        match kind {
            ActionKind::Like => Action::Like { identifier },
            ActionKind::Unlike => Action::Unlike { identifier },
            ActionKind::Repost => Action::Repost { identifier },
            ActionKind::UndoRepost => Action::UndoRepost { identifier },
            ActionKind::Bookmark => Action::Bookmark { identifier },
            ActionKind::RemoveBookmark => Action::RemoveBookmark { identifier },
            ActionKind::Reply => Action::Reply {
                identifier,
                text: String::from("calm"),
            },
        }
    }

    fn like(identifier: &str) -> Action {
        action(ActionKind::Like, identifier)
    }

    fn run(ledger: &mut Ledger) -> u64 {
        match ledger.step() {
            Step::Run { token, .. } => token,
            other => panic!("expected an action to run, found {other:?}"),
        }
    }

    #[test]
    fn gestures_on_different_facets_of_one_post_are_all_queued() {
        let mut ledger = Ledger::default();
        assert_eq!(ledger.toggle(like("1")), Begun::Queued);
        assert_eq!(
            ledger.toggle(action(ActionKind::Bookmark, "1")),
            Begun::Queued
        );
        assert_eq!(ledger.toggle(like("2")), Begun::Queued);
        assert_eq!(
            ledger.pending(),
            [
                PostIdentifier(String::from("1")),
                PostIdentifier(String::from("2"))
            ]
        );
    }

    #[test]
    fn the_same_wish_twice_is_ignored() {
        let mut ledger = Ledger::default();
        ledger.toggle(like("1"));
        assert_eq!(ledger.toggle(like("1")), Begun::Ignored);
        run(&mut ledger);
        assert_eq!(ledger.toggle(like("1")), Begun::Ignored);
    }

    #[test]
    fn the_opposite_wish_before_the_action_runs_withdraws_it() {
        let mut ledger = Ledger::default();
        ledger.toggle(like("1"));
        assert_eq!(
            ledger.toggle(action(ActionKind::Unlike, "1")),
            Begun::Withdrawn
        );
        assert_eq!(ledger.step(), Step::Idle);
        assert!(ledger.is_idle());
    }

    #[test]
    fn the_opposite_wish_while_the_action_runs_is_queued_after_it() {
        let mut ledger = Ledger::default();
        ledger.toggle(like("1"));
        let first = run(&mut ledger);
        assert_eq!(
            ledger.toggle(action(ActionKind::Unlike, "1")),
            Begun::Queued
        );
        assert_eq!(ledger.step(), Step::Busy);
        assert!(ledger.succeed(first));
        assert_eq!(
            ledger.step(),
            Step::Run {
                token: 2,
                action: action(ActionKind::Unlike, "1")
            }
        );
    }

    #[test]
    fn actions_run_one_at_a_time_in_the_order_they_were_asked() {
        let mut ledger = Ledger::default();
        ledger.toggle(like("1"));
        ledger.toggle(like("2"));
        assert_eq!(
            ledger.step(),
            Step::Run {
                token: 1,
                action: like("1")
            }
        );
        assert_eq!(ledger.step(), Step::Busy);
        assert!(ledger.succeed(1));
        assert_eq!(
            ledger.step(),
            Step::Run {
                token: 2,
                action: like("2")
            }
        );
        ledger.succeed(2);
        assert_eq!(ledger.step(), Step::Idle);
    }

    #[test]
    fn only_the_running_action_answers_a_confirmation() {
        let mut ledger = Ledger::default();
        ledger.toggle(like("1"));
        ledger.toggle(like("2"));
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
        ledger.toggle(like("1"));
        let token = run(&mut ledger);
        assert!(ledger.succeed(token));
        assert!(!ledger.succeed(token));
        assert_eq!(ledger.fail(token), None);
        assert!(ledger.is_idle());
    }

    #[test]
    fn a_confirmed_wish_is_kept_until_a_page_agrees() {
        let mut ledger = Ledger::default();
        ledger.toggle(like("1"));
        let token = run(&mut ledger);
        ledger.succeed(token);
        assert_eq!(ledger.effects().count(), 1);
        let mut post = crate::feed::tests::make_post("1");
        ledger.agree(&post);
        assert_eq!(ledger.effects().count(), 1);
        post.is_liked = true;
        ledger.agree(&post);
        assert_eq!(ledger.effects().count(), 0);
    }

    #[test]
    fn a_released_wish_is_forgotten_but_an_unsettled_one_is_not() {
        let mut ledger = Ledger::default();
        ledger.toggle(like("1"));
        let token = run(&mut ledger);
        assert!(!ledger.release(token));
        ledger.succeed(token);
        assert!(ledger.release(token));
        assert_eq!(ledger.effects().count(), 0);
    }

    #[test]
    fn a_failure_with_its_undo_waiting_leaves_no_notice() {
        let mut ledger = Ledger::default();
        ledger.toggle(like("1"));
        let token = run(&mut ledger);
        ledger.toggle(action(ActionKind::Unlike, "1"));
        assert_eq!(ledger.fail(token), Some(Failure::Withdrawn));
        assert!(ledger.is_idle());
        assert_eq!(ledger.notice(), None);
    }

    #[test]
    fn a_failed_wish_stays_on_its_post_until_it_is_released() {
        let mut ledger = Ledger::default();
        ledger.toggle(like("1"));
        let token = run(&mut ledger);
        assert_eq!(ledger.fail(token), Some(Failure::Reverted(like("1"))));
        assert_eq!(ledger.effects().count(), 0);
        assert_eq!(
            ledger
                .outgoing(Delivery::Sending)
                .collect::<Vec<Outgoing>>(),
            [Outgoing::Action {
                post: PostIdentifier(String::from("1")),
                kind: ActionKind::Like,
                delivery: Delivery::Failed
            }]
        );
        assert!(ledger.is_idle());
        assert!(ledger.release(token));
        assert_eq!(ledger.outgoing(Delivery::Sending).count(), 0);
    }

    #[test]
    fn a_new_gesture_on_a_failed_facet_replaces_what_did_not_go_through() {
        let mut ledger = Ledger::default();
        ledger.toggle(like("1"));
        let token = run(&mut ledger);
        ledger.fail(token);
        assert_eq!(ledger.toggle(like("1")), Begun::Queued);
        assert_eq!(
            ledger
                .outgoing(Delivery::Sending)
                .collect::<Vec<Outgoing>>(),
            [Outgoing::Action {
                post: PostIdentifier(String::from("1")),
                kind: ActionKind::Like,
                delivery: Delivery::Sending
            }]
        );
    }

    #[test]
    fn a_failed_reply_stays_as_unsent_until_released() {
        let mut ledger = Ledger::default();
        let basalt_model::Entry::Post(draft) = crate::feed::tests::make_entry("draft") else {
            unreachable!()
        };
        ledger.reply(action(ActionKind::Reply, "1"), |_| draft.clone());
        assert_eq!(ledger.drafts().count(), 1);
        let token = run(&mut ledger);
        assert_eq!(ledger.fail(token), Some(Failure::Unsent));
        assert_eq!(
            ledger
                .outgoing(Delivery::Sending)
                .collect::<Vec<Outgoing>>(),
            [Outgoing::Reply {
                entry: draft.identifier.clone(),
                delivery: Delivery::Failed
            }]
        );
        assert!(ledger.release(token));
        assert_eq!(ledger.drafts().count(), 0);
    }

    #[test]
    fn a_wish_that_cannot_leave_yet_is_reported_as_waiting_on_its_post() {
        let mut ledger = Ledger::default();
        ledger.toggle(like("1"));
        assert_eq!(
            ledger
                .outgoing(Delivery::Waiting)
                .collect::<Vec<Outgoing>>(),
            [Outgoing::Action {
                post: PostIdentifier(String::from("1")),
                kind: ActionKind::Like,
                delivery: Delivery::Waiting
            }]
        );
        let token = run(&mut ledger);
        assert_eq!(
            ledger
                .outgoing(Delivery::Waiting)
                .map(|outgoing| match outgoing {
                    Outgoing::Action { delivery, .. } | Outgoing::Reply { delivery, .. } =>
                        delivery,
                })
                .collect::<Vec<Delivery>>(),
            [Delivery::Sending]
        );
        ledger.succeed(token);
        assert_eq!(ledger.outgoing(Delivery::Waiting).count(), 0);
    }

    #[test]
    fn a_wish_that_timed_out_while_unreachable_is_queued_again() {
        let mut ledger = Ledger::default();
        ledger.toggle(like("1"));
        let token = run(&mut ledger);
        assert!(ledger.requeue(token));
        assert!(!ledger.requeue(token));
        assert_eq!(
            ledger.step(),
            Step::Run {
                token,
                action: like("1")
            }
        );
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
