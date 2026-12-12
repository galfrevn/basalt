use std::cell::RefCell;
use std::collections::{HashMap, HashSet};

use basalt_model::{Entry, EntryIdentifier, Reason};

use super::Rules;

const REMEMBERED: usize = 4096;

#[derive(Default)]
pub struct Verdicts(RefCell<Remembered>);

#[derive(Default)]
struct Remembered {
    revision: Option<u64>,
    reasons: HashMap<EntryIdentifier, Option<Reason>>,
}

impl Verdicts {
    pub fn judge(&self, rules: &Rules, entries: &[Entry]) -> Vec<Option<Reason>> {
        let mut remembered = self.0.borrow_mut();
        if remembered.revision != Some(rules.revision()) {
            remembered.reasons.clear();
            remembered.revision = Some(rules.revision());
        }
        let reasons = entries
            .iter()
            .map(|entry| match remembered.reasons.get(entry.identifier()) {
                Some(reason) => reason.clone(),
                None => {
                    let reason = rules.reason(entry);
                    remembered
                        .reasons
                        .insert(entry.identifier().clone(), reason.clone());
                    reason
                }
            })
            .collect();
        if remembered.reasons.len() > REMEMBERED {
            let present = entries
                .iter()
                .map(Entry::identifier)
                .collect::<HashSet<_>>();
            remembered
                .reasons
                .retain(|identifier, _| present.contains(identifier));
        }
        reasons
    }
}
