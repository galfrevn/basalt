use std::fs;
use std::io;
use std::net::SocketAddr;
use std::path::{Path, PathBuf};

pub struct AddressFile {
    path: PathBuf,
}

impl AddressFile {
    pub fn publish(folder: &Path, address: SocketAddr) -> io::Result<Self> {
        fs::create_dir_all(folder)?;
        let path = folder.join("bridge-address");
        crate::token::replace(&path, &address.to_string())?;
        Ok(Self { path })
    }
}

impl Drop for AddressFile {
    fn drop(&mut self) {
        let _ = fs::remove_file(&self.path);
    }
}
