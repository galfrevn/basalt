use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

use basalt_model::Account;
use serde::{Deserialize, Serialize};

use crate::preferences;
use crate::storage::{self, Storage};

const NAME: &str = "roster.json";
const VERSION: u32 = 1;
const CARRIED: [&str; 4] = ["home.json", "history.json", "reading.json", "filters.json"];

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
struct Stored {
    version: u32,
    active: String,
    accounts: Vec<Account>,
}

pub struct Roster {
    root: PathBuf,
    accounts: Vec<Account>,
    active: String,
}

impl Roster {
    pub fn open(root: PathBuf, now: SystemTime) -> Self {
        if let Some(stored) = read(&path(&root)).filter(|stored| !stored.accounts.is_empty()) {
            let is_known = stored
                .accounts
                .iter()
                .any(|account| account.identifier == stored.active);
            let active = if is_known {
                stored.active
            } else {
                stored
                    .accounts
                    .first()
                    .map(|account| account.identifier.clone())
                    .unwrap_or_default()
            };
            return Self {
                root,
                accounts: stored.accounts,
                active,
            };
        }
        let first = Account::new(identify(now));
        let mut roster = Self {
            root,
            active: first.identifier.clone(),
            accounts: vec![first],
        };
        if let Err(failure) = roster.adopt() {
            log::warn!("earlier reading not moved into the first account {failure}");
        }
        if roster.save().is_err() {
            log::warn!("account list not saved");
        }
        roster
    }

    pub fn accounts(&self) -> &[Account] {
        &self.accounts
    }

    pub fn active(&self) -> &str {
        &self.active
    }

    pub fn storage(&self, identifier: &str) -> Storage {
        Storage::of(&self.root, identifier)
    }

    pub fn add(&mut self, now: SystemTime) -> Account {
        let account = Account::new(identify(now));
        self.accounts.push(account.clone());
        if self.save().is_err() {
            log::warn!("account list not saved");
        }
        account
    }

    pub fn activate(&mut self, identifier: &str) {
        let is_known = self
            .accounts
            .iter()
            .any(|account| account.identifier == identifier);
        if self.active == identifier || !is_known {
            return;
        }
        self.active = String::from(identifier);
        if self.save().is_err() {
            log::warn!("account list not saved");
        }
    }

    pub fn identify(
        &mut self,
        identifier: &str,
        handle: String,
        name: Option<String>,
        avatar: Option<String>,
    ) -> bool {
        let Some(account) = self
            .accounts
            .iter_mut()
            .find(|account| account.identifier == identifier)
        else {
            return false;
        };
        let next = Account {
            identifier: String::from(identifier),
            handle: Some(handle),
            name: name.or_else(|| account.name.clone()),
            avatar: avatar.or_else(|| account.avatar.clone()),
        };
        if account == &next {
            return false;
        }
        *account = next;
        if self.save().is_err() {
            log::warn!("account list not saved");
        }
        true
    }

    pub fn remove(&mut self, identifier: &str, now: SystemTime) -> String {
        let Some(position) = self
            .accounts
            .iter()
            .position(|account| account.identifier == identifier)
        else {
            return self.active.clone();
        };
        self.accounts.remove(position);
        if fs::remove_dir_all(storage::folder(&self.root, identifier)).is_err() {
            log::warn!("account storage not removed");
        }
        if self.accounts.is_empty() {
            self.accounts.push(Account::new(identify(now)));
        }
        if self.active == identifier {
            let next = position.min(self.accounts.len() - 1);
            self.active = self.accounts[next].identifier.clone();
        }
        if self.save().is_err() {
            log::warn!("account list not saved");
        }
        self.active.clone()
    }

    fn adopt(&mut self) -> io::Result<()> {
        let account = storage::folder(&self.root, &self.active);
        fs::create_dir_all(&account)?;
        for name in CARRIED {
            let from = self.root.join(name);
            if from.exists() {
                fs::rename(&from, account.join(name))?;
            }
        }
        preferences::carve(&self.root, &account)
    }

    fn save(&self) -> io::Result<()> {
        fs::create_dir_all(&self.root)?;
        let content = serde_json::to_string_pretty(&Stored {
            version: VERSION,
            active: self.active.clone(),
            accounts: self.accounts.clone(),
        })
        .map_err(io::Error::other)?;
        fs::write(path(&self.root), content)
    }
}

fn path(root: &Path) -> PathBuf {
    root.join(NAME)
}

fn read(path: &Path) -> Option<Stored> {
    serde_json::from_str::<Stored>(&fs::read_to_string(path).ok()?)
        .ok()
        .filter(|stored| stored.version == VERSION)
}

fn identify(now: SystemTime) -> String {
    let moment = now
        .duration_since(UNIX_EPOCH)
        .map(|elapsed| elapsed.as_nanos())
        .unwrap_or_default();
    format!("{moment:032x}")
}

pub fn profile(identifier: &str) -> [u8; 16] {
    let mut bytes = [0u8; 16];
    for (index, slot) in bytes.iter_mut().enumerate() {
        let start = index * 2;
        *slot = identifier
            .get(start..start + 2)
            .and_then(|pair| u8::from_str_radix(pair, 16).ok())
            .unwrap_or_default();
    }
    bytes
}

#[cfg(test)]
mod tests {
    use std::time::Duration;

    use super::*;

    fn moment(seconds: u64) -> SystemTime {
        UNIX_EPOCH + Duration::from_secs(seconds)
    }

    #[test]
    fn a_folder_without_a_list_becomes_one_account_that_keeps_the_earlier_reading() {
        let folder = tempfile::tempdir().unwrap();
        let root = folder.path().to_path_buf();
        fs::write(root.join("home.json"), "{\"version\":1}").unwrap();
        fs::write(root.join("history.json"), "{\"visits\":[]}").unwrap();
        fs::write(
            root.join("preferences.json"),
            "{\"theme\":\"light\",\"hiddenPosts\":[\"one\"]}",
        )
        .unwrap();

        let roster = Roster::open(root.clone(), moment(1));

        assert_eq!(roster.accounts().len(), 1);
        let account = roster.storage(roster.active()).account;
        assert_eq!(
            fs::read_to_string(account.join("home.json")).unwrap(),
            "{\"version\":1}"
        );
        assert_eq!(
            fs::read_to_string(account.join("history.json")).unwrap(),
            "{\"visits\":[]}"
        );
        assert!(!root.join("home.json").exists());
        assert!(
            fs::read_to_string(account.join("personal.json"))
                .unwrap()
                .contains("one")
        );
        let shared = fs::read_to_string(root.join("preferences.json")).unwrap();
        assert!(shared.contains("light"));
        assert!(!shared.contains("\"one\""));
    }

    #[test]
    fn an_account_that_was_added_is_read_back_with_the_one_that_was_active() {
        let folder = tempfile::tempdir().unwrap();
        let root = folder.path().to_path_buf();
        let second = {
            let mut roster = Roster::open(root.clone(), moment(1));
            let second = roster.add(moment(2));
            roster.activate(&second.identifier);
            roster.identify(
                &second.identifier,
                String::from("reader"),
                Some(String::from("Quiet Reader")),
                None,
            );
            second.identifier
        };

        let roster = Roster::open(root, moment(3));

        assert_eq!(roster.accounts().len(), 2);
        assert_eq!(roster.active(), second);
        assert_eq!(roster.accounts()[1].name.as_deref(), Some("Quiet Reader"));
    }

    #[test]
    fn adding_an_account_leaves_the_reader_on_the_one_being_read() {
        let folder = tempfile::tempdir().unwrap();
        let mut roster = Roster::open(folder.path().to_path_buf(), moment(1));
        let first = String::from(roster.active());

        let second = roster.add(moment(2));

        assert_eq!(roster.active(), first);
        roster.activate(&second.identifier);
        assert_eq!(roster.active(), second.identifier);
    }

    #[test]
    fn signing_out_of_an_account_removes_only_its_own_folder() {
        let folder = tempfile::tempdir().unwrap();
        let root = folder.path().to_path_buf();
        let mut roster = Roster::open(root.clone(), moment(1));
        let first = String::from(roster.active());
        let second = roster.add(moment(2)).identifier;
        roster.activate(&second);
        for identifier in [&first, &second] {
            let account = storage::folder(&root, identifier);
            fs::create_dir_all(&account).unwrap();
            fs::write(account.join("home.json"), identifier).unwrap();
        }

        let active = roster.remove(&second, moment(3));

        assert_eq!(active, first);
        assert!(storage::folder(&root, &first).join("home.json").exists());
        assert!(!storage::folder(&root, &second).exists());
        assert_eq!(roster.accounts().len(), 1);
    }

    #[test]
    fn signing_out_of_the_only_account_leaves_a_fresh_one_in_its_place() {
        let folder = tempfile::tempdir().unwrap();
        let root = folder.path().to_path_buf();
        let mut roster = Roster::open(root.clone(), moment(1));
        let only = String::from(roster.active());
        let account = storage::folder(&root, &only);
        fs::create_dir_all(&account).unwrap();
        fs::write(account.join("home.json"), "kept").unwrap();

        let active = roster.remove(&only, moment(2));

        assert_ne!(active, only);
        assert_eq!(roster.accounts().len(), 1);
        assert_eq!(roster.active(), active);
        assert!(!account.exists());
    }

    #[test]
    fn an_identifier_reads_back_as_the_sixteen_bytes_of_a_browsing_profile() {
        let identifier = identify(moment(1));

        assert_eq!(identifier.len(), 32);
        assert_eq!(
            profile(&identifier).len(),
            16,
            "a browsing profile is named by sixteen bytes"
        );
        assert_ne!(profile(&identify(moment(2))), profile(&identifier));
    }

    #[test]
    fn a_list_that_names_an_account_it_does_not_hold_falls_back_to_the_first() {
        let folder = tempfile::tempdir().unwrap();
        let root = folder.path().to_path_buf();
        fs::write(
            path(&root),
            "{\"version\":1,\"active\":\"gone\",\"accounts\":[{\"identifier\":\"one\"}]}",
        )
        .unwrap();

        let roster = Roster::open(root, moment(1));

        assert_eq!(roster.active(), "one");
    }
}
