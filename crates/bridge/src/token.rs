use std::fs::{self, OpenOptions};
use std::io::{self, Write};
use std::os::unix::fs::{OpenOptionsExt, PermissionsExt};
use std::path::{Path, PathBuf};

pub struct Token {
    path: PathBuf,
    value: String,
}

impl Token {
    pub fn open(folder: &Path) -> io::Result<Self> {
        fs::create_dir_all(folder)?;
        let path = folder.join("bridge-token");
        if !path.exists() {
            let value = random()?;
            let temporary = temporary(&path, &value)?;
            let outcome = fs::hard_link(&temporary, &path);
            fs::remove_file(temporary)?;
            if let Err(failure) = outcome
                && failure.kind() != io::ErrorKind::AlreadyExists
            {
                return Err(failure);
            }
        }
        fs::set_permissions(&path, fs::Permissions::from_mode(0o600))?;
        let value = fs::read(&path)?;
        if value.len() != 64 || !value.iter().all(u8::is_ascii_hexdigit) {
            log::warn!("bridge token invalid");
            let mut token = Self {
                path,
                value: String::new(),
            };
            token.regenerate()?;
            return Ok(token);
        }
        let value = String::from_utf8(value).map_err(|_| io::Error::other("invalid token"))?;
        Ok(Self { path, value })
    }

    pub fn value(&self) -> &str {
        &self.value
    }

    pub fn regenerate(&mut self) -> io::Result<()> {
        let value = random()?;
        replace(&self.path, &value)?;
        self.value = value;
        Ok(())
    }
}

pub(crate) fn replace(path: &Path, value: &str) -> io::Result<()> {
    let temporary = temporary(path, value)?;
    if let Err(failure) = fs::rename(&temporary, path) {
        let _ = fs::remove_file(temporary);
        return Err(failure);
    }
    Ok(())
}

fn random() -> io::Result<String> {
    let mut bytes = [0_u8; 32];
    getrandom::fill(&mut bytes).map_err(|_| io::Error::other("random generation failed"))?;
    Ok(bytes.iter().map(|byte| format!("{byte:02x}")).collect())
}

fn temporary(path: &Path, value: &str) -> io::Result<PathBuf> {
    let temporary = path.with_extension(random()?);
    let mut file = OpenOptions::new()
        .write(true)
        .create_new(true)
        .mode(0o600)
        .open(&temporary)?;
    if let Err(failure) = file
        .write_all(value.as_bytes())
        .and_then(|()| file.sync_all())
    {
        let _ = fs::remove_file(&temporary);
        return Err(failure);
    }
    Ok(temporary)
}
