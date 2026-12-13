use std::path::{Path, PathBuf};

const ACCOUNTS: &str = "accounts";

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Storage {
    pub shared: PathBuf,
    pub account: PathBuf,
}

impl Storage {
    pub fn of(root: &Path, identifier: &str) -> Self {
        Self {
            shared: root.to_path_buf(),
            account: folder(root, identifier),
        }
    }
}

#[cfg(test)]
impl Storage {
    pub fn single(folder: PathBuf) -> Self {
        Self {
            shared: folder.clone(),
            account: folder,
        }
    }
}

pub fn folder(root: &Path, identifier: &str) -> PathBuf {
    root.join(ACCOUNTS).join(identifier)
}
