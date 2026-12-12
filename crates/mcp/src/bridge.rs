use std::fs;
use std::io::{Read, Write};
use std::net::{SocketAddr, TcpStream};
use std::path::PathBuf;
use std::time::Duration;

use serde::de::DeserializeOwned;

use crate::post::{Post, Reading};
use crate::reference::PostReference;
use crate::summary::Summary;
use crate::surface::Surface;

const PATIENCE: Duration = Duration::from_secs(2);
const LARGEST_RESPONSE: u64 = 32 * 1024 * 1024;

#[derive(Debug, PartialEq, Eq, thiserror::Error)]
pub enum BridgeError {
    #[error(
        "Basalt's local bridge is not running. Open Basalt and turn on Local bridge in Settings, \
         under Plugins."
    )]
    NotRunning,
    #[error(
        "The local bridge refused the token. Try again; if it keeps failing, turn Local bridge \
         off and on in Basalt's settings."
    )]
    Refused,
    #[error("Basalt is signed out. Sign in to Basalt, then open the feed to read.")]
    SignedOut,
    #[error("not cached")]
    NotCached,
    #[error("The local bridge sent a response this server does not understand.")]
    Unexpected,
}

pub struct Bridge {
    folder: PathBuf,
}

impl Bridge {
    pub fn new(folder: PathBuf) -> Self {
        Self { folder }
    }

    pub fn surfaces(&self) -> Result<Vec<Summary>, BridgeError> {
        self.get("/v1/surfaces")
    }

    pub fn feed(&self, surface: Surface) -> Result<Vec<Post>, BridgeError> {
        self.get(&format!("/v1/feed?surface={}", surface.name()))
    }

    pub fn post(&self, reference: &PostReference) -> Result<Reading, BridgeError> {
        self.get(&format!("/v1/post/{}", reference.identifier().0))
    }

    pub fn thread(&self, reference: &PostReference) -> Result<Vec<Post>, BridgeError> {
        self.get(&format!("/v1/thread/{}", reference.identifier().0))
    }

    fn get<Body: DeserializeOwned>(&self, path: &str) -> Result<Body, BridgeError> {
        let address = self.address()?;
        let token = self.token()?;
        let mut stream =
            TcpStream::connect_timeout(&address, PATIENCE).map_err(|_| BridgeError::NotRunning)?;
        stream
            .set_read_timeout(Some(PATIENCE))
            .and_then(|()| stream.set_write_timeout(Some(PATIENCE)))
            .and_then(|()| {
                write!(
                    stream,
                    "GET {path} HTTP/1.1\r\nHost: {address}\r\nAuthorization: Bearer {token}\r\n\
                     Connection: close\r\n\r\n"
                )
            })
            .map_err(|_| BridgeError::NotRunning)?;
        let mut response = Vec::new();
        stream
            .take(LARGEST_RESPONSE)
            .read_to_end(&mut response)
            .map_err(|_| BridgeError::Unexpected)?;
        let mut headers = [httparse::EMPTY_HEADER; 16];
        let mut parsed = httparse::Response::new(&mut headers);
        let Ok(httparse::Status::Complete(length)) = parsed.parse(&response) else {
            return Err(BridgeError::Unexpected);
        };
        match parsed.code {
            Some(200) => {
                serde_json::from_slice(&response[length..]).map_err(|_| BridgeError::Unexpected)
            }
            Some(401 | 403) => Err(BridgeError::Refused),
            Some(404) => Err(BridgeError::NotCached),
            Some(503) => Err(BridgeError::SignedOut),
            _ => Err(BridgeError::Unexpected),
        }
    }

    fn token(&self) -> Result<String, BridgeError> {
        let saved = fs::read_to_string(self.folder.join("bridge-token"))
            .map_err(|_| BridgeError::NotRunning)?;
        let token = saved.trim();
        if !token.is_empty() && token.bytes().all(|byte| byte.is_ascii_hexdigit()) {
            Ok(token.to_string())
        } else {
            Err(BridgeError::NotRunning)
        }
    }

    fn address(&self) -> Result<SocketAddr, BridgeError> {
        let published = fs::read_to_string(self.folder.join("bridge-address"))
            .map_err(|_| BridgeError::NotRunning)?;
        let address = published
            .trim()
            .parse::<SocketAddr>()
            .map_err(|_| BridgeError::NotRunning)?;
        if address.ip().is_loopback() {
            Ok(address)
        } else {
            Err(BridgeError::NotRunning)
        }
    }
}
