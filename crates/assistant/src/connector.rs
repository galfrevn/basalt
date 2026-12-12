use std::io::{Read, Write};
use std::net::{TcpStream, ToSocketAddrs};
use std::time::Duration;

use native_tls::TlsConnector;

use crate::{Abort, AssistantError, Endpoint};

const CONNECT_TIMEOUT: Duration = Duration::from_secs(10);
const IDLE_TIMEOUT: Duration = Duration::from_secs(120);
const WRITE_TIMEOUT: Duration = Duration::from_secs(15);

pub trait Wire: Read + Write + Send {}

impl<T: Read + Write + Send> Wire for T {}

pub trait Connector: Send + Sync {
    fn connect(&self, endpoint: &Endpoint, abort: &Abort) -> Result<Box<dyn Wire>, AssistantError>;
}

pub struct Network;

impl Connector for Network {
    fn connect(&self, endpoint: &Endpoint, abort: &Abort) -> Result<Box<dyn Wire>, AssistantError> {
        let addresses = (endpoint.host.as_str(), endpoint.port)
            .to_socket_addrs()
            .map_err(|_| AssistantError::Unreachable)?;
        let mut failure = AssistantError::Unreachable;
        let mut connected = None;
        for address in addresses {
            match TcpStream::connect_timeout(&address, CONNECT_TIMEOUT) {
                Ok(stream) => {
                    connected = Some(stream);
                    break;
                }
                Err(error) => failure = AssistantError::connecting(&error),
            }
        }
        let stream = connected.ok_or(failure)?;
        let configured = stream
            .set_read_timeout(Some(IDLE_TIMEOUT))
            .and_then(|()| stream.set_write_timeout(Some(WRITE_TIMEOUT)))
            .and_then(|()| stream.try_clone());
        let shutter = configured.map_err(|error| AssistantError::connecting(&error))?;
        abort.attach(Box::new(shutter));
        if !endpoint.is_secure {
            return Ok(Box::new(stream));
        }
        let secured = TlsConnector::new()
            .map_err(|_| AssistantError::Unreachable)?
            .connect(&endpoint.host, stream)
            .map_err(|_| AssistantError::Unreachable)?;
        Ok(Box::new(secured))
    }
}
