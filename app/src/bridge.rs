use std::io;
use std::path::PathBuf;
use std::sync::Arc;

use basalt_bridge::{Cache, Server, Token};
use serde::Serialize;

#[derive(Serialize)]
pub struct BridgeStatus {
    address: String,
    token: String,
}

pub struct Bridge {
    folder: PathBuf,
    port: u16,
    cache: Arc<dyn Cache>,
    running: Option<(Server, Token)>,
}

impl Bridge {
    pub fn new(folder: PathBuf, port: u16, cache: Arc<dyn Cache>) -> Self {
        Self {
            folder,
            port,
            cache,
            running: None,
        }
    }

    pub fn start(&mut self) -> io::Result<()> {
        if self.running.is_none() {
            let token = Token::open(&self.folder)?;
            let server = Server::start(
                self.port,
                token.value().to_string(),
                Arc::clone(&self.cache),
            )?;
            self.running = Some((server, token));
        }
        Ok(())
    }

    pub fn stop(&mut self) {
        self.running = None;
    }

    pub fn status(&self) -> Option<BridgeStatus> {
        self.running.as_ref().map(|(server, token)| BridgeStatus {
            address: format!("http://{}", server.address()),
            token: token.value().to_string(),
        })
    }

    pub fn regenerate(&mut self) -> io::Result<()> {
        if let Some((server, token)) = self.running.as_mut() {
            token.regenerate()?;
            server.set_token(token.value().to_string());
        } else {
            Token::open(&self.folder)?.regenerate()?;
        }
        Ok(())
    }
}

pub fn disable<Failure>(
    bridge: &mut Bridge,
    write: impl FnOnce() -> Result<(), Failure>,
) -> Result<(), Failure> {
    bridge.stop();
    write()
}

#[cfg(test)]
mod tests {
    use std::io::{Read, Write};
    use std::net::TcpStream;
    use std::sync::Arc;

    struct Empty;

    impl basalt_bridge::Cache for Empty {
        fn feed(
            &self,
            _: basalt_bridge::Surface,
        ) -> Result<Option<basalt_bridge::Response>, basalt_bridge::SignedOut> {
            Ok(None)
        }
        fn post(
            &self,
            _: &basalt_model::PostIdentifier,
        ) -> Result<Option<basalt_bridge::Response>, basalt_bridge::SignedOut> {
            Ok(None)
        }
        fn surfaces(&self) -> Result<basalt_bridge::Response, basalt_bridge::SignedOut> {
            Ok(basalt_bridge::Response::Surfaces(vec![]))
        }
    }

    fn response(status: &super::BridgeStatus, token: &str) -> String {
        let address = status.address.strip_prefix("http://").unwrap();
        let mut stream = TcpStream::connect(address).unwrap();
        write!(
            stream,
            "GET /v1/surfaces HTTP/1.1\r\nHost: {address}\r\nAuthorization: Bearer {token}\r\n\r\n"
        )
        .unwrap();
        let mut response = String::new();
        stream.read_to_string(&mut response).unwrap();
        response
    }

    #[test]
    fn starting_stopping_and_regenerating_changes_the_running_bridge() {
        let folder = tempfile::tempdir().unwrap();
        let mut bridge = super::Bridge::new(folder.path().to_path_buf(), 0, Arc::new(Empty));
        assert!(bridge.status().is_none());
        bridge.start().unwrap();
        let first = bridge.status().unwrap();
        assert!(response(&first, &first.token).starts_with("HTTP/1.1 200"));
        bridge.regenerate().unwrap();
        let next = bridge.status().unwrap();
        assert_ne!(first.token, next.token);
        assert_eq!(first.address, next.address);
        assert!(response(&next, &first.token).starts_with("HTTP/1.1 401"));
        assert!(response(&next, &next.token).starts_with("HTTP/1.1 200"));
        bridge.stop();
        assert!(bridge.status().is_none());
        bridge.start().unwrap();
        assert_eq!(bridge.status().unwrap().token, next.token);
    }

    #[test]
    fn regenerating_while_stopped_changes_the_next_token() {
        let folder = tempfile::tempdir().unwrap();
        let mut bridge = super::Bridge::new(folder.path().to_path_buf(), 0, Arc::new(Empty));
        let previous = basalt_bridge::Token::open(folder.path())
            .unwrap()
            .value()
            .to_string();
        bridge.regenerate().unwrap();
        bridge.start().unwrap();
        assert_ne!(bridge.status().unwrap().token, previous);
    }

    #[test]
    fn a_failed_disable_write_still_stops_the_listener() {
        let folder = tempfile::tempdir().unwrap();
        let mut bridge = super::Bridge::new(folder.path().to_path_buf(), 0, Arc::new(Empty));
        bridge.start().unwrap();
        let address = bridge.status().unwrap().address;
        let outcome = super::disable(&mut bridge, || Err::<(), _>("write failed"));
        assert_eq!(outcome, Err("write failed"));
        assert!(bridge.status().is_none());
        assert!(TcpStream::connect(address.strip_prefix("http://").unwrap()).is_err());
    }
}
