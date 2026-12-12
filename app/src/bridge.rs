use std::collections::BTreeMap;
use std::io;
use std::path::{Path, PathBuf};
use std::sync::Arc;

use basalt_bridge::{AddressFile, Cache, Server, Token};
use serde::Serialize;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BridgeStatus {
    address: String,
    token: String,
    mcp_configuration: Option<String>,
}

pub struct Bridge {
    folder: PathBuf,
    port: u16,
    cache: Arc<dyn Cache>,
    running: Option<(Server, Token, AddressFile)>,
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
            let address = AddressFile::publish(&self.folder, server.address())?;
            self.running = Some((server, token, address));
        }
        Ok(())
    }

    pub fn stop(&mut self) {
        self.running = None;
    }

    pub fn status(&self) -> Option<BridgeStatus> {
        self.running
            .as_ref()
            .map(|(server, token, _)| BridgeStatus {
                address: format!("http://{}", server.address()),
                token: token.value().to_string(),
                mcp_configuration: std::env::current_exe().ok().and_then(|application| {
                    mcp_configuration(&application.with_file_name("basalt-mcp"))
                }),
            })
    }

    pub fn regenerate(&mut self) -> io::Result<()> {
        if let Some((server, token, _)) = self.running.as_mut() {
            token.regenerate()?;
            server.set_token(token.value().to_string());
        } else {
            Token::open(&self.folder)?.regenerate()?;
        }
        Ok(())
    }
}

fn mcp_configuration(command: &Path) -> Option<String> {
    let command = command.is_file().then(|| command.to_str())??;
    let server = BTreeMap::from([("command", command)]);
    let configuration = BTreeMap::from([("mcpServers", BTreeMap::from([("basalt", server)]))]);
    serde_json::to_string_pretty(&configuration).ok()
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
        fn thread(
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
        let published = folder.path().join("bridge-address");
        assert_eq!(
            format!("http://{}", std::fs::read_to_string(&published).unwrap()),
            next.address
        );
        bridge.stop();
        assert!(bridge.status().is_none());
        assert!(!published.exists());
        bridge.start().unwrap();
        assert_eq!(bridge.status().unwrap().token, next.token);
    }

    #[test]
    fn the_mcp_configuration_names_the_server_binary_only_when_it_exists() {
        let folder = tempfile::tempdir().unwrap();
        let command = folder.path().join("basalt-mcp");
        assert!(super::mcp_configuration(&command).is_none());
        std::fs::write(&command, "").unwrap();
        assert_eq!(
            super::mcp_configuration(&command).unwrap(),
            format!(
                "{{\n  \"mcpServers\": {{\n    \"basalt\": {{\n      \"command\": \"{}\"\n    }}\n  }}\n}}",
                command.display()
            )
        );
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
}
