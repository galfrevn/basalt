use std::cell::RefCell;
use std::collections::{HashMap, HashSet};

use basalt_model::{Entry, EntryIdentifier, Reason};

use super::Rules;
use super::place::Place;

const REMEMBERED: usize = 4096;

#[derive(Default)]
pub struct Verdicts(RefCell<Remembered>);

#[derive(Default)]
struct Remembered {
    revision: Option<u64>,
    reasons: HashMap<(EntryIdentifier, Place), Option<Reason>>,
}

impl Verdicts {
    pub fn judge(&self, rules: &Rules, place: Place, entries: &[Entry]) -> Vec<Option<Reason>> {
        let mut remembered = self.0.borrow_mut();
        if remembered.revision != Some(rules.revision()) {
            remembered.reasons.clear();
            remembered.revision = Some(rules.revision());
        }
        let reasons = entries
            .iter()
            .map(|entry| {
                let key = (entry.identifier().clone(), place);
                match remembered.reasons.get(&key) {
                    Some(reason) => reason.clone(),
                    None => {
                        let reason = rules.reason(entry, place);
                        remembered.reasons.insert(key, reason.clone());
                        reason
                    }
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
                .retain(|(identifier, _), _| present.contains(identifier));
        }
        reasons
    }
}
